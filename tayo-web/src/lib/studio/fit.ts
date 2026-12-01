/**
 * How well a published opening fits one person: what a browser may send about them (names only),
 * and the one scorer that reads a job title against their target role, their field and their skills.
 * The company sheet and the Research screen both use it, so the same role gets the same reason in both.
 */
import {
  namedSkills,
  skillNames,
  trackFor,
  trackNames,
  trackTerms,
} from "./model.ts";
import type { Opening } from "./boards.ts";

export class AskError extends Error {
  status = 400;
}

/** What the browser sends: names only. The résumé text is never part of it. */
export type SheetAsk = {
  name: string;
  target: string;
  skills: string[];
  tracks: string[];
  mail: boolean;
};

export function readAsk(body: unknown): SheetAsk {
  if (!body || typeof body !== "object" || Array.isArray(body))
    throw new AskError("Send a JSON object.");
  const data = body as Record<string, unknown>;
  const line = (value: unknown, max: number, tooLong: string) => {
    if (value === undefined || value === null) return "";
    if (typeof value !== "string")
      throw new AskError("Send the name and the target role as text.");
    if (value.length > max) throw new AskError(tooLong);
    return value.replace(/\s+/g, " ").trim();
  };
  const names = (
    value: unknown,
    known: readonly string[],
    max: number,
    what: string,
  ) => {
    if (value === undefined || value === null) return [];
    if (!Array.isArray(value) || value.some((item) => typeof item !== "string"))
      throw new AskError("Send " + what + " as a list of names.");
    const given = [...new Set(value as string[])];
    if (given.length > max)
      throw new AskError("Send at most " + max + " " + what + ".");
    if (given.some((name) => !known.includes(name)))
      throw new AskError("Tayo does not know one of these " + what + ".");
    return given;
  };
  if (data.mail !== undefined && typeof data.mail !== "boolean")
    throw new AskError("Send mail as true or false.");
  return {
    name: line(data.name, 100, "Keep the name under 100 characters."),
    target: line(data.target, 150, "Keep the target role under 150 characters."),
    skills: names(data.skills, skillNames, 60, "skills"),
    tracks: names(data.tracks, trackNames, 6, "fields"),
    mail: data.mail === true,
  };
}

export type Match = { score: 0 | 1 | 2 | 3; why: string };
/** A match with what its title shares with the person: words of the target and skills of the résumé. */
export type Seen = Match & { found: string[]; named: string[] };

const ignored = new Set(["of", "and", "the", "for", "in", "at"]);
// A target word also matches its plain inflections: "engineer" finds "Engineers" and "Engineering".
const endings = "(?:s|es|ing|er|ers|ed)?";
const escapePattern = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The words of a role that count, in lower case and without "of", "and" and the like, each with the pattern that finds it in a title. */
export function targetWords(target: string) {
  const words = target
    .toLowerCase()
    .split(/[^\p{L}\p{N}+#.]+/u)
    .map((word) => word.replace(/^\.+|\.+$/g, ""))
    .filter((word) => word.length >= 2 && !ignored.has(word));
  return [...new Set(words)].map((word) => ({
    word,
    pattern: new RegExp(
      "(?:^|[^\\p{L}\\p{N}])" +
        escapePattern(word) +
        (word.length >= 4 && /^\p{L}+$/u.test(word) ? endings : "") +
        "(?![\\p{L}\\p{N}])",
      "iu",
    ),
  }));
}

const some = (names: string[]) => names.slice(0, 4).join(", ");

// Three of the short cues that find skills in a résumé mean something else in a job title:
// "TS/SCI" is a security clearance, "Rest of World" a sales territory, "Managed Services" a product.
// For those skills the title or posting has to say the word itself.
const spelledOut: Record<string, RegExp> = {
  TypeScript: /typescript/i,
  APIs: /(?:^|[^a-z0-9])apis?(?![a-z0-9])/i,
  Leadership: /leadership/i,
};
/** Which of the given skills a job title or a posting's text names. */
export function skillsIn(text: string, skills: readonly string[]) {
  return namedSkills(text, skills).filter(
    (name) => !Object.hasOwn(spelledOut, name) || spelledOut[name].test(text),
  );
}

/** Prepares one ask, then scores openings against it by their title. */
export function matcher(ask: Pick<SheetAsk, "target" | "skills" | "tracks">) {
  const words = targetWords(ask.target);
  let fields: { terms: RegExp; why: string }[] = [];
  if (ask.target) {
    const track = trackFor(ask.target);
    if ("terms" in track)
      fields = [{ terms: track.terms, why: "Same field as your target" }];
  } else
    fields = ask.tracks.flatMap((name) => {
      const terms = trackTerms(name);
      return terms
        ? [{ terms, why: "In a field your résumé shows (" + name + ")" }]
        : [];
    });
  return (opening: Pick<Opening, "role" | "description">): Seen => {
    const title = opening.role;
    const named = skillsIn(title, ask.skills);
    const found = words
      .filter(({ pattern }) => pattern.test(title))
      .map(({ word }) => word);
    let score: Match["score"] = 0;
    let lead = "";
    if (words.length && found.length === words.length) {
      score = 3;
      lead = "Title matches your target";
    } else {
      const field = fields.find(({ terms }) => terms.test(title));
      if (field) {
        score = 2;
        lead = field.why;
      } else if (named.length) {
        score = 1;
        lead = "Title names " + some(named);
      }
    }
    if (!score) return { score: 0, why: "", found, named };
    const parts = [lead];
    if (score < 3 && found.length) parts.push("title has " + some(found));
    if (score > 1 && named.length) parts.push("names " + some(named));
    if (opening.description) {
      const more = skillsIn(opening.description, ask.skills).filter(
        (name) => !named.includes(name),
      );
      if (more.length) parts.push("posting names " + some(more));
    }
    return { score, why: parts.join(" · "), found, named };
  };
}

export function scoreOpening(
  ask: Pick<SheetAsk, "target" | "skills" | "tracks">,
  opening: Pick<Opening, "role" | "description">,
): Match {
  const { score, why } = matcher(ask)(opening);
  return { score, why };
}

/**
 * Every opening of every board as the matcher sees it, and the rank that orders openings of one level.
 * Pass one list of openings for each board, or null for a board that was not read.
 */
export function seenBoards(
  ask: Pick<SheetAsk, "target" | "skills" | "tracks">,
  boards: readonly (readonly Pick<Opening, "role" | "description">[] | null)[],
) {
  const read = matcher(ask);
  const seen = boards.map((openings) => openings?.map(read) ?? []);
  // A shared word says more when few titles carry it: "frontend" tells more than "developer".
  // Only titles are counted, because only some boards publish the posting text in their list.
  const carried = new Map<string, number>();
  let titles = 0;
  for (const board of seen)
    for (const { found, named } of board) {
      titles++;
      for (const key of [...found.map((word) => "w " + word), ...named.map((name) => "s " + name)])
        carried.set(key, (carried.get(key) ?? 0) + 1);
    }
  const telling = (key: string) =>
    Math.log((titles + 1) / ((carried.get(key) ?? 0) + 0.5));
  const rank = ({ found, named }: Pick<Seen, "found" | "named">) =>
    Math.round(
      [...found.map((word) => "w " + word), ...named.map((name) => "s " + name)].reduce(
        (sum, key) => sum + telling(key),
        0,
      ) * 1000,
    ) / 1000;
  return { seen, rank };
}

/** A listed role: its employer, its level, and the rank that orders roles of one level. */
type Placed = { company: string; score: number; rank: number };
/** One number for how close a role is: the level first, then the rank within it. Higher is closer. */
export const closeness = (role: Pick<Placed, "score" | "rank">) =>
  role.score * 1000 + role.rank;

/**
 * The roles a list keeps when there are more than it holds. Closer roles come first. Where equally
 * close roles do not all fit, employers take turns, each in the order its own board lists them,
 * so no employer is left out because of its place in the alphabet.
 */
export function listed<Row extends Placed>(roles: Row[], max: number): Row[] {
  if (roles.length <= max) return roles;
  const tiers = new Map<number, Row[]>();
  for (const role of roles) {
    const tier = tiers.get(closeness(role));
    if (tier) tier.push(role);
    else tiers.set(closeness(role), [role]);
  }
  const kept: Row[] = [];
  for (const key of [...tiers.keys()].sort((a, b) => b - a)) {
    const tier = tiers.get(key)!;
    if (tier.length <= max - kept.length) {
      kept.push(...tier);
      continue;
    }
    const queues = new Map<string, Row[]>();
    for (const role of tier) {
      const queue = queues.get(role.company);
      if (queue) queue.push(role);
      else queues.set(role.company, [role]);
    }
    for (let turn = 0; kept.length < max; turn++)
      for (const queue of queues.values())
        if (turn < queue.length && kept.length < max) kept.push(queue[turn]);
    break;
  }
  return kept;
}
