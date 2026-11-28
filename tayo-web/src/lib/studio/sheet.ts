/**
 * The company sheet: which employers have open roles that fit a person's target and résumé skills.
 * Plain logic over what the job boards returned, plus the Excel writer. Nothing here is invented:
 * every company, role, place and link comes from a board reading.
 */
import ExcelJS from "exceljs";
import {
  boards,
  namedSkills,
  skillNames,
  trackFor,
  trackNames,
  trackTerms,
} from "./model.ts";
import type { BoardReading, Opening } from "./boards.ts";
import type { SheetNumbers } from "../mail/letters.ts";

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
type Seen = Match & { found: string[]; named: string[] };
const levels = ["", "Skill", "Same field", "Strong"] as const;

const ignored = new Set(["of", "and", "the", "for", "in", "at"]);
// A target word also matches its plain inflections: "engineer" finds "Engineers" and "Engineering".
const endings = "(?:s|es|ing|er|ers|ed)?";
const escapePattern = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function targetWords(target: string) {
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
  APIs: /(?:^|[^a-z0-9])apis?(?![a-z0-9])|graphql/i,
  Leadership: /leadership/i,
};
function skillsIn(text: string, skills: readonly string[]) {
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

export type RoleRow = {
  company: string;
  role: string;
  location: string;
  score: 1 | 2 | 3;
  /** Orders roles of one level, from what the title shares with the person. Higher is closer. */
  rank: number;
  match: string;
  why: string;
  url: string;
};
export type CompanyRow = {
  company: string;
  careers: string;
  reached: boolean;
  open: number;
  matching: number;
  /** Counted over all of the employer's open roles, not only the matching ones. */
  india: number;
  remote: number;
  best?: RoleRow;
  note: string;
};
export type Sheet = {
  ask: SheetAsk;
  numbers: SheetNumbers;
  companies: CompanyRow[];
  /** At most `maxRoles`, closest first. `numbers.matching` counts them all. */
  roles: RoleRow[];
  /** Employer boards that did not answer. */
  missed: string[];
  /** Sources the studio lists that are not single employers. */
  leftOut: string[];
};

export const maxRoles = 1500;
export const notReached = "Board not reached at the time of reading";
const india =
  /\b(india|bengaluru|bangalore|mumbai|hyderabad|gurgaon|gurugram|pune|delhi|noida|chennai|kolkata|ahmedabad)\b/i;
const remote = /remote/i;
const byName = (a: string, b: string) => a.localeCompare(b, "en");
const closeness = (role: RoleRow) => role.score * 1000 + role.rank;
const inIndia = (role: RoleRow) => Number(india.test(role.location));

/**
 * The roles the sheet lists when there are more than it holds. Closer roles come first. Where equally
 * close roles do not all fit, employers take turns, each in the order its own board lists them,
 * so no employer is left out because of its place in the alphabet.
 */
function listed(roles: RoleRow[], max: number) {
  if (roles.length <= max) return roles;
  const tiers = new Map<number, RoleRow[]>();
  for (const role of roles) {
    const tier = tiers.get(closeness(role));
    if (tier) tier.push(role);
    else tiers.set(closeness(role), [role]);
  }
  const kept: RoleRow[] = [];
  for (const key of [...tiers.keys()].sort((a, b) => b - a)) {
    const tier = tiers.get(key)!;
    if (tier.length <= max - kept.length) {
      kept.push(...tier);
      continue;
    }
    const queues = new Map<string, RoleRow[]>();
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

export function buildSheet(
  ask: SheetAsk,
  readings: BoardReading[],
  readAt: number,
): Sheet {
  const read = matcher(ask);
  const seen = readings.map((reading) => reading.openings?.map(read) ?? []);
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
  const rank = ({ found, named }: Seen) =>
    Math.round(
      [...found.map((word) => "w " + word), ...named.map((name) => "s " + name)].reduce(
        (sum, key) => sum + telling(key),
        0,
      ) * 1000,
    ) / 1000;
  const all: RoleRow[] = [];
  const companies = readings.map((reading, at): CompanyRow => {
    const row = { company: reading.name, careers: reading.careers };
    if (!reading.openings)
      return {
        ...row,
        reached: false,
        open: 0,
        matching: 0,
        india: 0,
        remote: 0,
        note: notReached,
      };
    let best: RoleRow | undefined;
    let matching = 0;
    let indian = 0;
    let remotes = 0;
    for (const [index, opening] of reading.openings.entries()) {
      if (india.test(opening.location)) indian++;
      if (remote.test(opening.location)) remotes++;
      const found = seen[at][index];
      if (!found.score) continue;
      matching++;
      const role: RoleRow = {
        company: reading.name,
        role: opening.role,
        location: opening.location,
        score: found.score,
        rank: rank(found),
        match: levels[found.score],
        why: found.why,
        url: opening.url,
      };
      all.push(role);
      // The closest role stands for the employer. Among equals, one in India is shown first.
      if (
        !best ||
        closeness(role) > closeness(best) ||
        (closeness(role) === closeness(best) && inIndia(role) > inIndia(best))
      )
        best = role;
    }
    return {
      ...row,
      reached: true,
      open: reading.openings.length,
      matching,
      india: indian,
      remote: remotes,
      best,
      note: reading.openings.length ? "" : "No open roles listed",
    };
  });
  companies.sort(
    (a, b) =>
      Number(b.reached) - Number(a.reached) ||
      b.matching - a.matching ||
      b.open - a.open ||
      byName(a.company, b.company),
  );
  const roles = listed(all, maxRoles).sort(
    (a, b) =>
      closeness(b) - closeness(a) ||
      byName(a.company, b.company) ||
      byName(a.role, b.role),
  );
  const closest = companies
    .flatMap((company) =>
      company.best ? [{ best: company.best, matching: company.matching }] : [],
    )
    .sort(
      (a, b) =>
        closeness(b.best) - closeness(a.best) ||
        inIndia(b.best) - inIndia(a.best) ||
        b.matching - a.matching ||
        byName(a.best.company, b.best.company),
    );
  return {
    ask,
    numbers: {
      target: ask.target,
      readAt,
      boardsRead: companies.filter((company) => company.reached).length,
      boardsMissed: companies.filter((company) => !company.reached).length,
      companies: companies.filter((company) => company.matching > 0).length,
      openings: companies.reduce((sum, company) => sum + company.open, 0),
      matching: all.length,
      top: closest.slice(0, 5).map(({ best }) => ({
        company: best.company,
        role: best.role.slice(0, 200),
        location: best.location.slice(0, 200),
        url: best.url,
      })),
    },
    companies,
    roles,
    missed: companies
      .filter((company) => !company.reached)
      .map((company) => company.company),
    leftOut: Object.values(boards)
      .filter((board) => !["greenhouse", "lever", "ashby"].includes(board.type))
      .map((board) => board.name),
  };
}

/** The day in India on which the boards were read, as the file's name. */
export function sheetFileName(readAt: number) {
  const day = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(readAt);
  return "Tayo-company-sheet-" + day + ".xlsx";
}

export function readAtInIndia(readAt: number) {
  const text = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(readAt);
  // Some systems put a narrow no-break space before am and pm. A plain space reads the same everywhere.
  return text.replace(/[  ]/g, " ") + " IST";
}

export const honestLines = [
  "Openings were read from each employer's public job board at the time above. They change daily: open the posting before you apply.",
  "Tayo has not applied to anything and has not contacted anyone.",
  "Tayo does not promise interviews or offers.",
] as const;

type SummaryRow = [label: string, value: string | number, kind?: "title" | "section"];

export function summaryRows(sheet: Sheet): SummaryRow[] {
  const { ask, numbers, missed, leftOut } = sheet;
  const count = (items: string[]) =>
    items.length ? items.length + ": " + items.join(", ") : "None";
  const shown =
    numbers.matching > sheet.roles.length
      ? numbers.matching.toLocaleString("en-IN") +
        " (the Matching roles sheet lists " +
        sheet.roles.length.toLocaleString("en-IN") +
        " of them: the closest, with employers taking turns where roles are equally close)"
      : numbers.matching;
  return [
    ["Tayo company sheet", "", "title"],
    [
      "",
      "Employers with open roles that fit you, read from their public job boards.",
    ],
    ["", ""],
    ["Prepared for", ask.name || "Name not given"],
    [
      "Target role",
      ask.target ||
        "None given, so roles are matched on the fields and skills in your résumé",
    ],
    ["Skills counted from your résumé", count(ask.skills)],
    ["Read at", readAtInIndia(numbers.readAt)],
    [
      "Employer job boards read",
      numbers.boardsRead + " of " + sheet.companies.length,
    ],
    ["Boards not reached", count(missed)],
    ["Employers with matching roles", numbers.companies],
    ["Open roles read", numbers.openings],
    ["Matching roles", shown],
    ["", ""],
    ["How matching works", "", "section"],
    [
      "Strong",
      ask.target
        ? "Every word of your target role is in the job title."
        : "Needs a target role. Add one to your career map and build the sheet again.",
    ],
    [
      "Same field",
      ask.target
        ? "The job title is in the same line of work as your target, by Tayo's list of words for that field."
        : "The job title is in a line of work your résumé shows, by Tayo's list of words for that field.",
    ],
    ["Skill", "The job title names a skill found in your résumé."],
    ["", ""],
    ["How to read the sheets", "", "section"],
    [
      "Companies",
      "One row for each employer. In India and Remote count all of that employer's open roles, not only the matching ones. Best match is its closest role; when several are equally close, one in India is shown first.",
    ],
    [
      "Matching roles",
      "One row for each matching role, closest first: by level, then by the words of your target and the skills of yours that the title has. A word that few job titles carry counts for more. Applied? and Notes are left blank for you.",
    ],
    ["", ""],
    ["Please note", "", "section"],
    ...honestLines.map((text): SummaryRow => ["", text]),
    ...(leftOut.length
      ? [
          [
            "",
            "Not included: " +
              leftOut.join(" and ") +
              ". They list work from many companies, so they are not single employers.",
          ] as SummaryRow,
        ]
      : []),
  ];
}

export const companyHeaders = (ask: Pick<SheetAsk, "target">) => [
  "Company",
  "Open roles",
  ask.target ? "Matching your target" : "Matching your résumé",
  "In India",
  "Remote",
  "Best match",
  "Where",
  "Job board",
  "Note",
];
export const roleHeaders = [
  "Company",
  "Role",
  "Location",
  "Match",
  "Why it matched",
  "Posting",
  "Applied?",
  "Notes",
];

const ink = "FF1B201E";
const linkBlue = "FF0563C1";
// A cell holds at most 500 characters, and none that XML cannot carry.
const cell = (text: string) =>
  text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, "").slice(0, 500);
type Value = string | number | { link: string; text: string };

function table(
  book: ExcelJS.Workbook,
  name: string,
  headers: string[],
  widths: number[],
  rows: Value[][],
) {
  const sheet = book.addWorksheet(name, {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  sheet.columns = widths.map((width) => ({ width }));
  const head = sheet.addRow(headers);
  head.height = 24;
  head.eachCell((item) => {
    item.font = { bold: true, color: { argb: "FFFFFFFF" } };
    item.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ink } };
    item.alignment = { vertical: "middle", wrapText: true };
  });
  for (const values of rows) {
    const row = sheet.addRow([]);
    values.forEach((value, index) => {
      const item = row.getCell(index + 1);
      item.alignment = { vertical: "top", wrapText: true };
      if (typeof value === "object") {
        // Excel refuses a link target longer than about 2,000 characters.
        if (value.link && value.link.length <= 2000) {
          item.value = { text: value.text, hyperlink: value.link };
          item.font = { color: { argb: linkBlue }, underline: true };
        }
      } else if (value !== "")
        item.value = typeof value === "number" ? value : cell(value);
    });
  }
  const last = sheet.getColumn(headers.length).letter;
  sheet.autoFilter = "A1:" + last + (rows.length + 1);
  return sheet;
}

/** Writes the sheet as an Excel workbook. Text stays text: no cell holds a formula. */
export async function writeWorkbook(sheet: Sheet): Promise<Buffer> {
  const book = new ExcelJS.Workbook();
  const when = new Date(sheet.numbers.readAt);
  book.creator = "Tayo";
  book.lastModifiedBy = "Tayo";
  book.created = when;
  book.modified = when;
  book.title = "Tayo company sheet";

  const summary = book.addWorksheet("Summary", {
    views: [{ showGridLines: false }],
  });
  summary.columns = [{ width: 34 }, { width: 100 }];
  for (const [label, value, kind] of summaryRows(sheet)) {
    const row = summary.addRow([
      cell(label),
      typeof value === "number" ? value : cell(value),
    ]);
    const [first, second] = [row.getCell(1), row.getCell(2)];
    first.alignment = { vertical: "top", wrapText: true };
    second.alignment = { vertical: "top", wrapText: true, horizontal: "left" };
    if (kind === "title") {
      first.font = { bold: true, size: 18, color: { argb: ink } };
      first.alignment = { vertical: "middle" };
      row.height = 30;
    } else
      first.font = {
        bold: true,
        color: { argb: ink },
        ...(kind === "section" ? { size: 12 } : {}),
      };
  }

  table(
    book,
    "Companies",
    companyHeaders(sheet.ask),
    [26, 12, 16, 10, 10, 46, 28, 18, 38],
    sheet.companies.map((company) => [
      company.company,
      company.open,
      company.matching,
      company.india,
      company.remote,
      company.best?.role ?? "",
      company.best?.location ?? "",
      { link: company.careers, text: "Open job board" },
      company.note,
    ]),
  );
  table(
    book,
    "Matching roles",
    roleHeaders,
    [24, 50, 30, 12, 52, 16, 11, 32],
    sheet.roles.map((role) => [
      role.company,
      role.role,
      role.location,
      role.match,
      role.why,
      { link: role.url, text: "Open posting" },
      "",
      "",
    ]),
  );
  return Buffer.from(await book.xlsx.writeBuffer());
}
