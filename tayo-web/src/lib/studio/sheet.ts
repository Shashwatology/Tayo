/**
 * The company sheet: which employers have open roles that fit a person's target and résumé skills.
 * Plain logic over what the job boards returned, plus the Excel writer. Nothing here is invented:
 * every company, role, place and link comes from a board reading.
 */
import ExcelJS from "exceljs";
import { boards } from "./model.ts";
import { india, type BoardReading } from "./boards.ts";
import type { SheetNumbers } from "../mail/letters.ts";
import { closeness, listed, seenBoards, type SheetAsk } from "./fit.ts";

// The ask and the scorer live in fit.ts, where the Research screen uses them without loading the Excel writer.
export {
  AskError,
  matcher,
  readAsk,
  scoreOpening,
  type Match,
  type SheetAsk,
} from "./fit.ts";

const levels = ["", "Skill", "Same field", "Strong"] as const;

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
const remote = /remote/i;
const byName = (a: string, b: string) => a.localeCompare(b, "en");
const inIndia = (role: RoleRow) => Number(india.test(role.location));

export function buildSheet(
  ask: SheetAsk,
  readings: BoardReading[],
  readAt: number,
): Sheet {
  // Scored by title, and ordered within a level by what each title shares with the person: see fit.ts.
  const { seen, rank } = seenBoards(
    ask,
    readings.map((reading) => reading.openings),
  );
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
