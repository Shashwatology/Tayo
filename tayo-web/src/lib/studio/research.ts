/**
 * Research: published openings ordered by how well they fit one person.
 *
 * The browser sends a target role and the names of the skills and fields found in the résumé, never
 * the résumé text. One employer's openings are ranked with their posting text where the board gives
 * it. A search across every employer is ranked by title alone, because only some boards publish the
 * posting text in their list and every employer has to be judged on the same thing.
 *
 * The levels and the words of each reason come from the scorer in fit.ts, which the company sheet
 * also uses. Nothing here is a percentage: a reason says what was found and nothing more.
 */
import {
  boards,
  directions,
  evidence,
  type Board,
  type Job,
  type Workspace,
} from "./model.ts";
import {
  AskError,
  closeness,
  listed,
  seenBoards,
  skillsIn,
  targetWords,
} from "./fit.ts";
import { india, type BoardReading } from "./boards.ts";

/** What leaves the browser to have openings ranked: names only. */
export type ResearchAsk = { target: string; skills: string[]; tracks: string[] };

/** The server takes a target of at most 150 characters and at most sixty skill names. */
export function researchAsk(
  work: Pick<Workspace, "source" | "target">,
): ResearchAsk {
  const source = work.source.trim();
  return {
    target: work.target.replace(/\s+/g, " ").trim().slice(0, 150).trim(),
    skills: source
      ? evidence(source)
          .map((skill) => skill.name)
          .slice(0, 60)
      : [],
    tracks: source ? directions(source).map(({ track }) => track.name) : [],
  };
}

/** Whether there is anything to rank by: a target role, a skill or a field. */
export const hasAsk = (ask: ResearchAsk) =>
  !!ask.target || ask.skills.length > 0 || ask.tracks.length > 0;

/**
 * How an opening fits. 3: the title holds every word of the target role. 2: the title is in the same
 * field. 1: the title or the posting names skills from the résumé. 0: nothing was found.
 * `why` is the sentence shown to the person, and is empty at level 0.
 */
export type Fit = { level: 0 | 1 | 2 | 3; why: string };
export type RankedJob = Job & { fit: Fit };

/** The words a typed title is searched by: lower case, without "of", "and" and the like, each once. */
export function titleWords(query: string): string[] {
  return targetWords(query).map(({ word }) => word);
}

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The "Role title" box. A title passes when it holds every word typed, in any order, so a title is
 * found while it is still being typed: "back engin" finds "Backend Engineer". A word of four letters
 * or more may sit inside a longer one. A shorter word has to start a word of the title: "ai" is in
 * "AI Engineer" and not in "Maintenance Engineer". With nothing to look for, every title passes.
 * Every title the scorer calls a match for a target role also passes that role typed here.
 */
export function titleFilter(query: string): (title: string) => boolean {
  const words = titleWords(query).map((word) =>
    word.length < 4
      ? new RegExp("(?:^|[^\\p{L}\\p{N}])" + escaped(word), "iu")
      : word,
  );
  if (!words.length) return () => true;
  return (title) => {
    const text = title.toLowerCase();
    return words.every((word) =>
      typeof word === "string" ? text.includes(word) : word.test(title),
    );
  };
}

// Boards write the same city in two ways. Typing either finds both.
const citySpellings = [
  ["bengaluru", "bangalore"],
  ["gurugram", "gurgaon"],
];
/**
 * The "Location" box: the place as the board writes it has to hold what was typed.
 * "India" also finds a posting that gives only an Indian city, as the company sheet counts it.
 */
export function placeFilter(where: string): (location: string) => boolean {
  const text = where.replace(/\s+/g, " ").trim().toLowerCase();
  if (!text) return () => true;
  if (text === "india") return (location) => india.test(location);
  const names = citySpellings.find((pair) => pair.includes(text)) ?? [text];
  return (location) => {
    const place = location.toLowerCase();
    return names.some((name) => place.includes(name));
  };
}

// An employer's own name can read as a skill ("Datadog" is also a monitoring tool), so it is taken out
// of its postings before they are read, as it is when the tracker compares a saved role with the résumé.
// Of a name in several words the first goes too: Grafana Labs writes "Grafana" in nearly every posting.
function withoutEmployer(text: string, company: string) {
  const name = company.trim();
  if (name.length < 3) return text;
  const [first, ...rest] = name.split(/\s+/);
  const names = rest.length && first.length >= 4 ? [name, first] : [name];
  return text.replace(new RegExp(names.map(escaped).join("|"), "gi"), " ");
}

/**
 * Each posting's own text. A sentence that more than half of one board's postings repeat is the
 * employer describing itself or its benefits, not this role: most Stripe postings open by saying that
 * companies use it to accept payments. Such sentences are left out before skills are looked for.
 * Sentences are compared by their words, so a different dash or apostrophe does not hide a repeat.
 * A board with fewer than eight postings is left as it is, because that is too few to tell.
 */
export function ownText(texts: readonly string[]): string[] {
  if (texts.length < 8) return [...texts];
  const split = texts.map((text) =>
    text
      .split(/\n+|(?<=[.!?:;])\s+/)
      .map((sentence) => ({
        sentence: sentence.trim(),
        words: sentence.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim(),
      }))
      .filter(({ words }) => words),
  );
  const carried = new Map<string, number>();
  for (const sentences of split)
    for (const words of new Set(sentences.map((item) => item.words)))
      carried.set(words, (carried.get(words) ?? 0) + 1);
  const half = texts.length / 2;
  return split.map((sentences) =>
    sentences
      .filter(({ words }) => (carried.get(words) ?? 0) <= half)
      .map(({ sentence }) => sentence)
      .join(" "),
  );
}

/** "Python", or "3 of your skills: Python, AWS, SQL", or the first four and how many more. */
function counted(names: string[]) {
  if (names.length === 1) return names[0];
  const more = names.length - 4;
  return (
    names.length +
    " of your skills: " +
    names.slice(0, 4).join(", ") +
    (more > 0 ? " and " + more + " more" : "")
  );
}

/**
 * One opening as a board lists it, with the department, team or category it is filed under.
 * `employer` is for a feed of many companies, where the listing names its own employer.
 */
export type ListedJob = { job: Job; department?: string; employer?: string };

/**
 * One board's openings, closest first, each with its reason.
 *
 * The title decides the level, as on the company sheet. Within the levels the title earns, the title's
 * own closeness comes first and the number of the résumé's skills the posting names settles the rest.
 * An opening whose title says nothing but whose posting names skills from the résumé is placed with
 * the openings whose title names a skill, and among those the one naming more skills comes first.
 * Openings that are equal keep the board's own order.
 *
 * Skills are looked for in the department and in the posting's own text: see `ownText`.
 * The rows come back without their posting text: a saved role is read again from its board.
 */
export function rankBoard(
  ask: ResearchAsk,
  rows: readonly ListedJob[],
): RankedJob[] {
  const { seen, rank } = seenBoards(ask, [
    rows.map(({ job, employer }) => ({
      role: withoutEmployer(job.role, employer ?? job.company),
    })),
  ]);
  const looking = ask.skills.length > 0;
  const own = looking
    ? ownText(
        rows.map(({ job, employer }) =>
          withoutEmployer(job.description, employer ?? job.company),
        ),
      )
    : [];
  const placed = rows.map(({ job, department }, index) => {
    const title = seen[0][index];
    const text = looking
      ? [department ?? "", own[index]].filter(Boolean).join("\n")
      : "";
    const posted = text
      ? skillsIn(text, ask.skills).filter((name) => !title.named.includes(name))
      : [];
    const level: Fit["level"] = title.score || (posted.length ? 1 : 0);
    const why = [
      title.why,
      posted.length
        ? (title.score ? "posting names " : "Posting names ") + counted(posted)
        : "",
    ]
      .filter(Boolean)
      .join(" · ");
    return {
      job: { ...job, description: "", fit: { level, why } },
      index,
      level,
      rank: rank(title),
      posted: posted.length,
      skills: title.named.length + posted.length,
    };
  });
  placed.sort(
    (a, b) =>
      b.level - a.level ||
      (a.level === 1
        ? b.skills - a.skills || b.rank - a.rank
        : b.rank - a.rank || b.posted - a.posted) ||
      a.index - b.index,
  );
  return placed.map(({ job }) => job);
}

/** What was typed in the two boxes of the Research screen. */
export type SearchFilters = { title: string; where: string };
export type SearchResult = {
  /** The closest openings, at most the cap. */
  jobs: RankedJob[];
  /** How many openings passed, before the list was cut to its cap. */
  matching: number;
  /** True when no title held the typed words, so the list is the closest roles by fit instead. */
  closest: boolean;
  /** Open roles on the boards that answered, before any filter. */
  openings: number;
  boardsRead: number;
  boards: number;
  /** Employers whose board did not answer. */
  missed: string[];
};
export const searchCap = 60;

/**
 * The closest openings across every employer board that answered.
 *
 * An opening is listed when its place and title pass the two boxes and, if no title was typed, when
 * it fits by its title: the target role, its field, or a skill of the résumé. With a title typed, the
 * typed words decide what is listed and the fit decides the order. Closest first; among openings that
 * are equally close, employers take turns, so one employer with many openings does not fill the list.
 */
export function searchBoards(
  ask: ResearchAsk,
  filters: SearchFilters,
  readings: readonly BoardReading[],
  max = searchCap,
): SearchResult {
  const typed = titleWords(filters.title).length > 0;
  const inTitle = titleFilter(filters.title);
  const inPlace = placeFilter(filters.where);
  const read = readings.filter((reading) => reading.openings);
  const rowsFor = (byTitle: boolean) => {
    const kept = read.map((reading) =>
      (reading.openings ?? []).filter(
        (opening) =>
          inPlace(opening.location) && (!byTitle || inTitle(opening.role)),
      ),
    );
    // A title that carries the employer's own name is read without it: "GitLab" is not the skill Git.
    const { seen, rank } = seenBoards(
      ask,
      kept.map((openings, board) =>
        openings.map(({ role }) => ({
          role: withoutEmployer(role, read[board].name),
        })),
      ),
    );
    return kept.flatMap((openings, board) =>
      openings.flatMap((opening, index) => {
        const { score, why } = seen[board][index];
        if (!score && !byTitle) return [];
        const { id, name } = read[board];
        const job: RankedJob = {
          // An opening whose board gave no usable id keeps its link as its id. It can still be saved, without its posting text.
          id: opening.id ? id + "/" + opening.id : opening.url,
          role: opening.role,
          company: name,
          location: opening.location,
          url: opening.url,
          description: "",
          fit: { level: score, why },
        };
        return [{ company: name, score, rank: rank(seen[board][index]), job }];
      }),
    );
  };
  let rows = rowsFor(typed);
  const closest = typed && rows.length === 0;
  if (closest) rows = rowsFor(false);
  // Which openings are kept is the company sheet's rule. They are then shown closest first, with
  // employers taking turns among openings that are equally close.
  const turns = new Map<string, number>();
  const shown = listed(rows, max)
    .map((row, index) => {
      const key = closeness(row) + " " + row.company;
      const turn = turns.get(key) ?? 0;
      turns.set(key, turn + 1);
      return { row, index, turn };
    })
    .sort(
      (a, b) =>
        closeness(b.row) - closeness(a.row) ||
        a.turn - b.turn ||
        a.index - b.index,
    );
  return {
    jobs: shown.map(({ row }) => row.job),
    matching: rows.length,
    closest,
    openings: read.reduce((sum, reading) => sum + (reading.openings?.length ?? 0), 0),
    boardsRead: read.length,
    boards: readings.length,
    missed: readings
      .filter((reading) => !reading.openings)
      .map((reading) => reading.name),
  };
}

/** The employer a ranked request names. Refuses anything that is not one of Tayo's sources. */
export function readBoard(body: unknown): Board {
  const board =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>).board
      : undefined;
  if (typeof board !== "string" || !Object.hasOwn(boards, board))
    throw new AskError("Choose an available employer.");
  return board as Board;
}

/** The two boxes as a search sends them. Both are optional and short. */
export function readFilters(body: unknown): SearchFilters {
  const data =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : {};
  const line = (value: unknown, max: number, what: string) => {
    if (value === undefined || value === null) return "";
    if (typeof value !== "string")
      throw new AskError("Send the " + what + " as text.");
    if (value.length > max)
      throw new AskError("Keep the " + what + " under " + max + " characters.");
    return value.replace(/\s+/g, " ").trim();
  };
  return {
    title: line(data.title, 150, "role title"),
    where: line(data.where, 80, "location"),
  };
}

/** Reads a small JSON body and refuses a large one before it is held in memory. */
export async function readBody(request: Request, limit = 16_384): Promise<unknown> {
  const tooLarge = () => {
    const error = new AskError("This request is too large.");
    error.status = 413;
    return error;
  };
  if (Number(request.headers.get("content-length") || 0) > limit) throw tooLarge();
  const reader = request.body?.getReader();
  if (!reader) throw new AskError("Send a JSON body.");
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      throw tooLarge();
    }
    text += decoder.decode(value, { stream: true });
  }
  text += decoder.decode();
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new AskError("Send valid JSON.");
  }
}

function isRanked(value: unknown): value is RankedJob {
  if (!value || typeof value !== "object") return false;
  const job = value as Record<string, unknown>;
  const fit = job.fit as Record<string, unknown> | null | undefined;
  return (
    ["id", "role", "company", "location", "url", "description"].every(
      (key) => typeof job[key] === "string",
    ) &&
    !!fit &&
    typeof fit === "object" &&
    [0, 1, 2, 3].includes(fit.level as number) &&
    typeof fit.why === "string"
  );
}
/**
 * One board's ranked openings. `titlesOnly` is true when skills were to be looked for in the postings
 * and their text could not be read this time, so only the titles were compared.
 */
export type BoardAnswer = { jobs: RankedJob[]; titlesOnly?: boolean };
/** What the browser accepts as one board's ranked openings. */
export function isBoardAnswer(value: unknown): value is BoardAnswer {
  const jobs = (value as { jobs?: unknown } | null)?.jobs;
  return Array.isArray(jobs) && jobs.every(isRanked);
}
export type SearchAnswer = SearchResult & { readAt: number };
/** What the browser accepts as a search across every employer. */
export function isSearchAnswer(value: unknown): value is SearchAnswer {
  if (!isBoardAnswer(value)) return false;
  const data = value as Record<string, unknown>;
  return (
    ["matching", "openings", "boardsRead", "boards", "readAt"].every(
      (key) => typeof data[key] === "number" && Number.isFinite(data[key]),
    ) &&
    typeof data.closest === "boolean" &&
    Array.isArray(data.missed) &&
    data.missed.every((name) => typeof name === "string")
  );
}

/** What a request came to: an answer, a request the screen no longer wants, or a sentence to show. */
export type Loaded<T> =
  | { ok: true; data: T }
  | { ok: false; aborted: true }
  | { ok: false; aborted: false; message: string };

export const loadMessages = {
  network:
    "Tayo’s server could not be reached. Check your connection, then retry.",
  slow: "This is taking too long. Retry in a moment.",
  unreadable:
    "Tayo’s server sent an answer that could not be read. Retry in a moment.",
  refused: "Tayo’s server could not answer just now. Retry in a moment.",
} as const;

export type LoadOptions<T> = {
  /** Aborted when the screen has moved on. A request aborted this way is never an error. */
  signal?: AbortSignal;
  /** Longest wait for one try, in milliseconds. */
  timeout?: number;
  /** How many times to try again when the network fails before an answer arrives. */
  retries?: number;
  /** The pause before trying again, in milliseconds. */
  wait?: number;
  fetcher?: typeof fetch;
  valid?: (data: unknown) => data is T;
};

/**
 * Asks Tayo's own server for JSON and never throws.
 *
 * A request the screen gave up on (the person chose another employer, or left the tab) comes back as
 * aborted and is not an error. A request that fails on the network before any answer arrives is tried
 * once more after a short pause, because a single dropped connection is common on the first request
 * to a server that was asleep. Whatever still fails comes back as one plain sentence: the server's own
 * when it sent one, otherwise one of `loadMessages`. A browser's own text, such as "Failed to fetch",
 * is never passed on.
 */
export async function loadJson<T>(
  url: string,
  init: RequestInit = {},
  {
    signal,
    timeout = 20_000,
    retries = 1,
    wait = 700,
    fetcher = fetch,
    valid,
  }: LoadOptions<T> = {},
): Promise<Loaded<T>> {
  const gone: Loaded<T> = { ok: false, aborted: true };
  const failed = (message: string): Loaded<T> => ({
    ok: false,
    aborted: false,
    message,
  });
  for (let attempt = 0; ; attempt++) {
    if (signal?.aborted) return gone;
    const controller = new AbortController();
    const stop = () => controller.abort();
    signal?.addEventListener("abort", stop, { once: true });
    let late = false;
    const timer = setTimeout(() => {
      late = true;
      controller.abort();
    }, timeout);
    try {
      const response = await fetcher(url, { ...init, signal: controller.signal });
      const text = await response.text();
      let data: unknown;
      try {
        data = JSON.parse(text);
      } catch {
        return failed(response.ok ? loadMessages.unreadable : loadMessages.refused);
      }
      if (!response.ok) {
        const reason = (data as { error?: unknown } | null)?.error;
        return failed(
          typeof reason === "string" && reason ? reason : loadMessages.refused,
        );
      }
      if (valid && !valid(data)) return failed(loadMessages.unreadable);
      return { ok: true, data: data as T };
    } catch {
      if (signal?.aborted) return gone;
      if (late) return failed(loadMessages.slow);
      if (attempt >= retries) return failed(loadMessages.network);
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", stop);
    }
    // The pause ends early when the screen moves on.
    await new Promise<void>((resolve) => {
      const done = () => {
        clearTimeout(pause);
        signal?.removeEventListener("abort", done);
        resolve();
      };
      const pause = setTimeout(done, wait);
      signal?.addEventListener("abort", done, { once: true });
    });
  }
}
