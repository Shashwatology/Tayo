import { boards, postingUrl, safeUrl, type Board } from "./model.ts";

/** One published opening, as far as an employer's own list describes it. */
export type Opening = {
  role: string;
  location: string;
  url: string;
  /** Present only where the board's list already carries the posting text. */
  description?: string;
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

function fromGreenhouse(data: unknown): Opening[] {
  return rows(record(data).jobs).map((row) => ({
    role: line(row.title),
    location: line(record(row.location).name),
    url: postingUrl(row.absolute_url),
  }));
}
function fromLever(data: unknown): Opening[] {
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
  }));
}
function fromAshby(data: unknown): Opening[] {
  return rows(record(data).jobs)
    .filter((row) => row.isListed !== false)
    .map((row) => ({
      role: line(row.title),
      location: line(row.location),
      url: safeUrl(String(row.jobUrl ?? "")),
      description: posting(row.descriptionPlain),
    }));
}

/** The same addresses and request options the job discovery list uses, so both share one cached answer. */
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

/** Every opening one employer board lists now. Throws when the board cannot be read. */
export async function listOpenings(
  id: Board,
  signal: AbortSignal,
  fetcher: typeof fetch = fetch,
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
  return found.filter((opening) => opening.url && opening.role);
}

export type ReadOptions = {
  /** Longest wait for one board, in milliseconds. */
  perBoard?: number;
  /** Longest wait for all of them together. */
  overall?: number;
  fetcher?: typeof fetch;
};

/** Reads every employer board at once. A board that fails or is late comes back with `openings: null`; this never throws. */
export async function readEmployerBoards({
  perBoard = 8000,
  overall = 20000,
  fetcher = fetch,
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
