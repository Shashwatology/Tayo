import { boards, postingUrl, safeUrl, type Board } from "./model.ts";

/** One published opening, as far as an employer's own list describes it. */
export type Opening = {
  role: string;
  location: string;
  url: string;
  /** Present only where the board's list already carries the posting text. */
  description?: string;
  /** The posting's id on its own board. Present only when the reading asked for ids. */
  id?: string;
};
export type EmployerSource = "greenhouse" | "lever" | "ashby";
export type BoardReading = {
  id: Board;
  name: string;
  type: EmployerSource;
  /** The employer's public job board, for a person to open. */
  careers: string;
  /** null when the board did not answer in time. */
  openings: Opening[] | null;
};

const employerSources: readonly string[] = ["greenhouse", "lever", "ashby"];
const ids = Object.keys(boards) as Board[];
/** Boards that belong to a single employer. Marketplaces and feeds are not employers. */
export const employerBoards = ids.filter((id) =>
  employerSources.includes(boards[id].type),
);
export const otherSources = ids
  .filter((id) => !employerSources.includes(boards[id].type))
  .map((id) => boards[id].name);

/** A place in India as a board writes it: the country's name or one of its large cities, in either spelling. */
export const india =
  /\b(india|bengaluru|bangalore|mumbai|hyderabad|gurgaon|gurugram|pune|delhi|noida|chennai|kolkata|ahmedabad)\b/i;

export function careersUrl(id: Board) {
  const { type, slug } = boards[id];
  if (type === "greenhouse") return "https://boards.greenhouse.io/" + slug;
  if (type === "lever") return "https://jobs.lever.co/" + slug;
  return "https://jobs.ashbyhq.com/" + slug;
}

type Row = Record<string, unknown>;
const record = (value: unknown): Row =>
  value && typeof value === "object" ? (value as Row) : {};
const rows = (value: unknown): Row[] =>
  Array.isArray(value) ? value.map(record) : [];
const line = (value: unknown) =>
  typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, 500) : "";
const posting = (value: unknown) =>
  typeof value === "string"
    ? value
        .replace(/<[^>]*>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 10000)
    : "";

type Listed = Opening & { id: string };
/** An id the job discovery route accepts when a posting is opened again to be saved. Anything else is left out. */
const postingId = (value: unknown) =>
  (typeof value === "string" || typeof value === "number") &&
  /^[a-zA-Z0-9-]{1,80}$/.test(String(value))
    ? String(value)
    : "";
// Ashby postings are found again by the last part of their address, as the job discovery route does.
const lastPart = (url: string) => {
  try {
    return new URL(url).pathname.split("/").filter(Boolean).pop() ?? "";
  } catch {
    return "";
  }
};

function fromGreenhouse(data: unknown): Listed[] {
  return rows(record(data).jobs).map((row) => ({
    role: line(row.title),
    location: line(record(row.location).name),
    url: postingUrl(row.absolute_url),
    id: postingId(row.id),
  }));
}
function fromLever(data: unknown): Listed[] {
  return rows(data).map((row) => ({
    role: line(row.text),
    location: line(record(row.categories).location),
    url: safeUrl(String(row.hostedUrl ?? "")),
    description: posting(
      [
        row.descriptionPlain,
        ...rows(row.lists).map((list) => [list.text, list.content].join(" ")),
      ].join(" "),
    ),
    id: postingId(row.id),
  }));
}
function fromAshby(data: unknown): Listed[] {
  return rows(record(data).jobs)
    .filter((row) => row.isListed !== false)
    .map((row) => {
      const url = safeUrl(String(row.jobUrl ?? ""));
      return {
        role: line(row.title),
        location: line(row.location),
        url,
        description: posting(row.descriptionPlain),
        id: postingId(lastPart(url)),
      };
    });
}

/**
 * The same addresses and request options the job discovery list uses, so both share one cached answer.
 * (When job discovery ranks one Greenhouse board by a person's skills it asks for the posting text as well, at another address.)
 */
function listRequest(id: Board): [string, RequestInit] {
  const { type, slug } = boards[id];
  if (type === "greenhouse")
    return ["https://boards-api.greenhouse.io/v1/boards/" + slug + "/jobs", {}];
  if (type === "lever")
    return ["https://api.lever.co/v0/postings/" + slug + "?mode=json", {}];
  return [
    "https://api.ashbyhq.com/posting-api/job-board/" + slug,
    {
      headers: {
        Accept: "application/json",
        "User-Agent": "Tayo-Career-Studio/1.0",
      },
    },
  ];
}

const withoutId = ({ role, location, url, description }: Listed): Opening =>
  description === undefined
    ? { role, location, url }
    : { role, location, url, description };

/**
 * Every opening one employer board lists now. Throws when the board cannot be read.
 * With `ids`, each opening also carries its id on the board, so it can be opened again and saved.
 */
export async function listOpenings(
  id: Board,
  signal: AbortSignal,
  fetcher: typeof fetch = fetch,
  ids = false,
): Promise<Opening[]> {
  const { type } = boards[id];
  if (!employerSources.includes(type)) throw new Error("Not an employer board");
  const [url, init] = listRequest(id);
  const response = await fetcher(url, {
    ...init,
    signal,
    redirect: "error",
    next: { revalidate: 300 },
  });
  if (!response.ok) throw new Error("Board unavailable");
  const data: unknown = await response.json();
  const found =
    type === "greenhouse"
      ? fromGreenhouse(data)
      : type === "lever"
        ? fromLever(data)
        : fromAshby(data);
  const kept = found.filter((opening) => opening.url && opening.role);
  return ids ? kept : kept.map(withoutId);
}

export type ReadOptions = {
  /** Longest wait for one board, in milliseconds. */
  perBoard?: number;
  /** Longest wait for all of them together. */
  overall?: number;
  fetcher?: typeof fetch;
  /** Keep each posting's id on its board. */
  ids?: boolean;
};

/** Reads every employer board at once. A board that fails or is late comes back with `openings: null`; this never throws. */
export async function readEmployerBoards({
  perBoard = 8000,
  overall = 20000,
  fetcher = fetch,
  ids = false,
}: ReadOptions = {}): Promise<BoardReading[]> {
  const deadline = AbortSignal.timeout(overall);
  return Promise.all(
    employerBoards.map(async (id): Promise<BoardReading> => {
      let openings: Opening[] | null = null;
      try {
        openings = await listOpenings(
          id,
          AbortSignal.any([deadline, AbortSignal.timeout(perBoard)]),
          fetcher,
          ids,
        );
      } catch {}
      return {
        id,
        name: boards[id].name,
        type: boards[id].type as EmployerSource,
        careers: careersUrl(id),
        openings,
      };
    }),
  );
}

/** Every employer board's titles, places, links and posting ids, with the time they were read. */
export type TitleReading = { readAt: number; readings: BoardReading[] };
export type TitleReaderOptions = Omit<ReadOptions, "ids"> & {
  now?: () => number;
  /** How long a complete reading is used again, in milliseconds. The boards themselves are cached for as long. */
  fresh?: number;
  /** How long a reading with a board missing is used again. */
  partial?: number;
};

/**
 * Reads every employer board for a search across all of them, and keeps the answer on this server:
 * five minutes when every board answered, one minute when a board is missing, not at all when none did.
 * Searches that arrive while a reading is under way share it. The posting text is left out, so what is
 * kept is small and every employer is judged on the same thing: the title.
 */
export function titleReader({
  now = Date.now,
  fresh = 300_000,
  partial = 60_000,
  ...options
}: TitleReaderOptions = {}) {
  let kept: TitleReading | null = null;
  let underway: Promise<TitleReading> | null = null;
  return function read(): Promise<TitleReading> {
    if (kept) {
      const whole = kept.readings.every((reading) => reading.openings);
      if (now() - kept.readAt < (whole ? fresh : partial))
        return Promise.resolve(kept);
    }
    underway ??= readEmployerBoards({ ...options, ids: true })
      .then((readings) => {
        const reading: TitleReading = {
          readAt: now(),
          readings: readings.map((item) => ({
            ...item,
            openings:
              item.openings?.map(({ role, location, url, id }) => ({
                role,
                location,
                url,
                id,
              })) ?? null,
          })),
        };
        kept = readings.some((item) => item.openings) ? reading : null;
        return reading;
      })
      .finally(() => {
        underway = null;
      });
    return underway;
  };
}
