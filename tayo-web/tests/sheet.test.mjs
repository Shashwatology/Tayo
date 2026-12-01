import test from "node:test";
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import {
  AskError,
  buildSheet,
  companyHeaders,
  honestLines,
  maxRoles,
  notReached,
  readAsk,
  readAtInIndia,
  roleHeaders,
  scoreOpening,
  sheetFileName,
  summaryRows,
  writeWorkbook,
} from "../src/lib/studio/sheet.ts";
import {
  careersUrl,
  employerBoards,
  otherSources,
  readEmployerBoards,
} from "../src/lib/studio/boards.ts";
import { boards } from "../src/lib/studio/model.ts";

const refuses = (body, message) =>
  assert.throws(
    () => readAsk(body),
    (error) =>
      error instanceof AskError && error.status === 400 && message.test(error.message),
  );
const ask = (fields = {}) => ({
  name: "Test Candidate",
  target: "Software Engineer",
  skills: [],
  tracks: [],
  mail: false,
  ...fields,
});
const opening = (role, location = "", url = "https://jobs.example.com/" + encodeURIComponent(role)) => ({
  role,
  location,
  url,
});
const reading = (name, openings) => ({
  id: name.toLowerCase(),
  name,
  type: "greenhouse",
  careers: "https://boards.greenhouse.io/" + name.toLowerCase(),
  openings,
});

test("the ask is a name, a target and known names of skills and fields, and nothing else gets through", () => {
  assert.deepEqual(
    readAsk({
      name: "  Test   Candidate ",
      target: "Software\tEngineer",
      skills: ["React", "SQL", "React"],
      tracks: ["Software engineering"],
      mail: true,
    }),
    {
      name: "Test Candidate",
      target: "Software Engineer",
      skills: ["React", "SQL"],
      tracks: ["Software engineering"],
      mail: true,
    },
  );
  assert.deepEqual(readAsk({}), { name: "", target: "", skills: [], tracks: [], mail: false });
  assert.equal(readAsk({ mail: false }).mail, false);
  for (const body of [null, undefined, "text", 7, []]) refuses(body, /JSON object/);
  refuses({ name: 7 }, /as text/);
  refuses({ target: ["Engineer"] }, /as text/);
  refuses({ name: "n".repeat(101) }, /name under 100/);
  refuses({ target: "t".repeat(151) }, /target role under 150/);
  assert.equal(readAsk({ name: "n".repeat(100), target: "t".repeat(150) }).target.length, 150);
  refuses({ skills: "React" }, /skills as a list/);
  refuses({ skills: ["React", 3] }, /skills as a list/);
  refuses({ skills: ["React", "Telepathy"] }, /does not know one of these skills/);
  refuses({ skills: Array.from({ length: 61 }, (_, i) => "skill " + i) }, /at most 60 skills/);
  refuses({ tracks: ["Software engineering", "Astrology"] }, /does not know one of these fields/);
  refuses({ tracks: Array.from({ length: 7 }, (_, i) => "field " + i) }, /at most 6 fields/);
  refuses({ mail: "yes" }, /true or false/);
  // The refusal never repeats what was sent.
  assert.throws(() => readAsk({ skills: ["<script>"] }), (error) => !error.message.includes("script"));
});

test("a title is strong when it holds every word of the target, allowing plain endings", () => {
  const strong = (target, title) => scoreOpening(ask({ target }), opening(title)).score === 3;
  assert.deepEqual(scoreOpening(ask(), opening("Senior Software Engineer, Payments")), {
    score: 3,
    why: "Title matches your target",
  });
  assert.ok(strong("software engineer", "SOFTWARE ENGINEER II"));
  assert.ok(strong("Software engineer", "Software Engineering Manager"));
  assert.ok(strong("Software engineer", "Staff Software Engineers (Platform)"));
  assert.ok(strong("Head of Design", "Head of Product Design"));
  assert.ok(strong("Head of Design", "Design Head"), "of is not a word that has to be found");
  assert.ok(strong("C++ developer", "Senior C++ Developer"));
  assert.ok(!strong("C++ developer", "C Developer"));
  assert.ok(strong("QA engineer", "QA Engineer II"));
  assert.ok(!strong("QA engineer", "Qatar Engineer"), "a short word has to match whole");
  assert.ok(!strong("Data engineer", "Database Engineer"), "data is not database");
  assert.ok(!strong("Product manager", "Production Manager"), "product is not production");
  assert.ok(!strong("Software engineer", "Software Sales"));
  assert.ok(!strong("Software engineer", "Hardware Engineer"));
  assert.ok(!strong("", "Software Engineer"), "no target, nothing is strong");
});

test("the next levels are the same field, then a skill named in the title", () => {
  assert.deepEqual(scoreOpening(ask(), opening("Backend Developer")), {
    score: 2,
    why: "Same field as your target",
  });
  assert.deepEqual(scoreOpening(ask({ skills: ["React", "SQL"] }), opening("Frontend Developer (React)")), {
    score: 2,
    why: "Same field as your target · names React",
  });
  assert.deepEqual(scoreOpening(ask({ skills: ["SQL", "Tableau"] }), opening("SQL and Tableau Analyst")), {
    score: 1,
    why: "Title names SQL, Tableau",
  });
  assert.deepEqual(scoreOpening(ask({ skills: ["SQL"] }), opening("Office Manager")), { score: 0, why: "" });
  assert.deepEqual(scoreOpening(ask({ skills: [] }), opening("Office Manager")), { score: 0, why: "" });
  // A target outside the listed fields can still be strong or match on a skill, never on a field.
  assert.equal(scoreOpening(ask({ target: "Teacher" }), opening("Software Engineer")).score, 0);
  assert.equal(scoreOpening(ask({ target: "Teacher" }), opening("Lead Teacher")).score, 3);
});

test("a clearance, a sales territory and a managed service are not taken for skills", () => {
  const skilled = ask({ skills: ["TypeScript", "APIs", "Leadership"] });
  assert.deepEqual(scoreOpening(skilled, opening("Senior Software Engineer (TS/SCI)")), {
    score: 3,
    why: "Title matches your target",
  });
  const other = ask({ target: "Teacher", skills: ["TypeScript", "APIs", "Leadership"] });
  for (const title of ["Account Executive, Rest of World", "Managed Services Lead", "Cleared Analyst, TS/SCI"])
    assert.equal(scoreOpening(other, opening(title)).score, 0, title);
  assert.deepEqual(scoreOpening(other, opening("API Platform Lead")), { score: 1, why: "Title names APIs" });
  // GraphQL is a skill of its own: a title that names it names APIs only for a résumé that lists GraphQL.
  assert.deepEqual(scoreOpening(other, opening("GraphQL and TypeScript Lead")), {
    score: 1,
    why: "Title names TypeScript",
  });
  assert.deepEqual(
    scoreOpening(ask({ target: "Teacher", skills: ["TypeScript", "GraphQL"] }), opening("GraphQL and TypeScript Lead")),
    { score: 1, why: "Title names TypeScript, GraphQL" },
  );
  assert.deepEqual(scoreOpening(other, opening("Head of Engineering Leadership")), {
    score: 1,
    why: "Title names Leadership",
  });
  assert.deepEqual(
    scoreOpening(skilled, { role: "Software Engineer", description: "Rest of World team, TS/SCI held, managed fleet." }),
    { score: 3, why: "Title matches your target" },
  );
});

test("without a target the résumé's own fields decide, and the reason says so", () => {
  const open = ask({ target: "", tracks: ["Data and analytics"], skills: ["Python"] });
  assert.deepEqual(scoreOpening(open, opening("Data Scientist")), {
    score: 2,
    why: "In a field your résumé shows (Data and analytics)",
  });
  assert.deepEqual(scoreOpening(open, opening("Python Instructor")), {
    score: 1,
    why: "Title names Python",
  });
  assert.equal(scoreOpening(open, opening("Account Executive")).score, 0);
  assert.equal(scoreOpening(ask({ target: "", tracks: [], skills: [] }), opening("Data Scientist")).score, 0);
});

test("a posting's own text adds to the reason and never to the score", () => {
  const skilled = ask({ skills: ["React", "Python", "AWS", "SQL"] });
  assert.deepEqual(
    scoreOpening(skilled, {
      role: "Software Engineer (React)",
      description: "You will build services in Python on AWS with React.",
    }),
    { score: 3, why: "Title matches your target · names React · posting names Python, AWS" },
  );
  assert.deepEqual(
    scoreOpening(skilled, { role: "Office Manager", description: "Python, AWS, SQL and React daily." }),
    { score: 0, why: "" },
  );
});

const readAt = Date.UTC(2026, 10, 28, 8, 35);
function fixture() {
  return buildSheet(
    ask({ skills: ["React", "SQL"] }),
    [
      reading("Alpha", [
        opening("Software Engineer", "San Francisco"),
        opening("Software Engineer, Payments", "Bengaluru, India"),
        opening("Recruiter", "Remote - India"),
        opening("Office Manager", "Dublin"),
      ]),
      reading("Bravo", []),
      reading("Charlie", null),
      reading("Delta", [
        opening("Backend Developer", "Remote"),
        opening("SQL Analyst", "Pune"),
        opening("Senior Software Engineer", "London"),
        opening("=SUM(1,2) Software Engineer", "Mumbai", "https://jobs.example.com/x?a=1&b=2"),
      ]),
      reading("Echo", [opening("Chef", "Paris")]),
    ],
    readAt,
  );
}

test("companies are ranked by matching roles, with boards not reached at the bottom", () => {
  const sheet = fixture();
  assert.deepEqual(
    sheet.companies.map((row) => [row.company, row.open, row.matching, row.india, row.remote, row.note]),
    [
      ["Delta", 4, 4, 2, 1, ""],
      ["Alpha", 4, 2, 2, 1, ""],
      ["Echo", 1, 0, 0, 0, ""],
      ["Bravo", 0, 0, 0, 0, "No open roles listed"],
      ["Charlie", 0, 0, 0, 0, notReached],
    ],
  );
  assert.equal(sheet.companies.at(-1).reached, false);
  // Among equally close roles the one in India stands for the employer.
  assert.equal(sheet.companies[1].best.location, "Bengaluru, India");
  assert.equal(sheet.companies[0].best.role, "=SUM(1,2) Software Engineer");
  assert.equal(sheet.companies[2].best, undefined);
  assert.deepEqual(sheet.missed, ["Charlie"]);
});

test("roles are listed closest first, then by employer, and the numbers count all of them", () => {
  const sheet = fixture();
  assert.deepEqual(
    sheet.roles.map((row) => [row.company, row.role, row.match]),
    [
      ["Alpha", "Software Engineer", "Strong"],
      ["Alpha", "Software Engineer, Payments", "Strong"],
      ["Delta", "=SUM(1,2) Software Engineer", "Strong"],
      ["Delta", "Senior Software Engineer", "Strong"],
      ["Delta", "Backend Developer", "Same field"],
      ["Delta", "SQL Analyst", "Skill"],
    ],
  );
  assert.deepEqual(sheet.numbers, {
    target: "Software Engineer",
    readAt,
    boardsRead: 4,
    boardsMissed: 1,
    companies: 2,
    openings: 9,
    matching: 6,
    top: [
      {
        company: "Delta",
        role: "=SUM(1,2) Software Engineer",
        location: "Mumbai",
        url: "https://jobs.example.com/x?a=1&b=2",
      },
      {
        company: "Alpha",
        role: "Software Engineer, Payments",
        location: "Bengaluru, India",
        url: "https://jobs.example.com/Software%20Engineer%2C%20Payments",
      },
    ],
  });
});

test("the role list stops at its cap while the count stays true, and employers take turns for the room", () => {
  const many = Array.from({ length: 7 }, (_, board) =>
    reading(
      "Employer " + board,
      Array.from({ length: 300 }, (_, i) => opening("Software Engineer " + i, "Remote")),
    ),
  );
  const sheet = buildSheet(ask(), many, readAt);
  assert.equal(sheet.numbers.matching, 2100);
  assert.equal(sheet.roles.length, maxRoles);
  const rows = (name) => sheet.roles.filter((row) => row.company === name);
  for (let board = 0; board < 7; board++) {
    const count = rows("Employer " + board).length;
    assert.ok(count === 214 || count === 215, "Employer " + board + " has " + count);
  }
  // Each employer's rows are the first its own board listed.
  assert.ok(rows("Employer 6").some((row) => row.role === "Software Engineer 0"));
  assert.ok(!rows("Employer 6").some((row) => row.role === "Software Engineer 299"));
  assert.equal(sheet.numbers.top.length, 5);
  assert.equal(new Set(sheet.numbers.top.map((item) => item.company)).size, 5);
  const matching = summaryRows(sheet).find(([label]) => label === "Matching roles")[1];
  assert.match(String(matching), /^2,100 \(the Matching roles sheet lists 1,500 of them: the closest, with employers taking turns/);

  // A closer level is never cut to make room for a weaker one.
  const mixed = buildSheet(
    ask(),
    [
      reading("Wide", Array.from({ length: 1490 }, (_, i) => opening("Backend Developer " + i))),
      reading("Narrow", Array.from({ length: 40 }, (_, i) => opening("Software Engineer " + i))),
    ],
    readAt,
  );
  assert.equal(mixed.numbers.matching, 1530);
  assert.equal(mixed.roles.filter((row) => row.match === "Strong").length, 40);
  assert.equal(mixed.roles.filter((row) => row.match === "Same field").length, 1460);
  assert.equal(mixed.roles[0].company, "Narrow");
});

test("within a level, a title with more of the target's words and more of the résumé's skills comes first", () => {
  const front = ask({ target: "Frontend Developer", skills: ["React"] });
  assert.deepEqual(scoreOpening(front, opening("Frontend Engineer (React)")), {
    score: 2,
    why: "Same field as your target · title has frontend · names React",
  });
  assert.deepEqual(scoreOpening(front, opening("Developer Advocate")), {
    score: 2,
    why: "Same field as your target · title has developer",
  });
  assert.deepEqual(scoreOpening(front, opening("React Trainer")), { score: 1, why: "Title names React" });
  const sheet = buildSheet(
    front,
    [
      reading("Zeta", [
        opening("Engineering Manager", "Pune"),
        opening("Frontend Engineer"),
        opening("Frontend Engineer (React)"),
        opening("Developer Advocate"),
        opening("Senior Frontend Developer"),
        opening("React Trainer"),
      ]),
      reading("Acme", [opening("Security Engineer", "Bengaluru"), opening("Backend Developer", "Berlin")]),
    ],
    readAt,
  );
  assert.deepEqual(
    sheet.roles.map((row) => [row.company, row.role, row.match]),
    [
      ["Zeta", "Senior Frontend Developer", "Strong"],
      ["Zeta", "Frontend Engineer (React)", "Same field"],
      ["Acme", "Backend Developer", "Same field"],
      ["Zeta", "Developer Advocate", "Same field"],
      ["Zeta", "Frontend Engineer", "Same field"],
      ["Acme", "Security Engineer", "Same field"],
      ["Zeta", "Engineering Manager", "Same field"],
      ["Zeta", "React Trainer", "Skill"],
    ],
  );
  // An employer is shown by its closest role, and a place in India only settles a tie.
  assert.equal(sheet.companies.find((row) => row.company === "Acme").best.role, "Backend Developer");
  assert.deepEqual(sheet.numbers.top.map((item) => item.role), ["Senior Frontend Developer", "Backend Developer"]);
});

test("a shared word that few titles carry counts for more than a common one", () => {
  const sheet = buildSheet(
    ask({ target: "Frontend Developer" }),
    [
      reading("Big", [
        ...Array.from({ length: 30 }, (_, i) => opening("Salesforce Developer " + i)),
        opening("Platform Engineer"),
        opening("Frontend Engineer", "Lisbon"),
      ]),
    ],
    readAt,
  );
  assert.equal(sheet.numbers.matching, 32);
  assert.equal(sheet.roles[0].role, "Frontend Engineer");
  assert.equal(sheet.roles.at(-1).role, "Platform Engineer");
  assert.equal(sheet.companies[0].best.role, "Frontend Engineer");
  assert.deepEqual(sheet.numbers.top, [
    { company: "Big", role: "Frontend Engineer", location: "Lisbon", url: "https://jobs.example.com/Frontend%20Engineer" },
  ]);
});

test("the summary says when and what was read, how matching works and what Tayo did not do", () => {
  const sheet = fixture();
  const rows = summaryRows(sheet);
  const value = (label) => rows.find((row) => row[0] === label)?.[1];
  assert.equal(value("Prepared for"), "Test Candidate");
  assert.equal(value("Target role"), "Software Engineer");
  assert.equal(value("Skills counted from your résumé"), "2: React, SQL");
  assert.equal(value("Read at"), readAtInIndia(readAt));
  assert.match(readAtInIndia(readAt), /^28 Nov 2026, 2:05 pm IST$/i);
  assert.doesNotMatch(readAtInIndia(readAt), /[  ]/);
  assert.equal(value("Employer job boards read"), "4 of 5");
  assert.equal(value("Boards not reached"), "1: Charlie");
  assert.equal(value("Employers with matching roles"), 2);
  assert.equal(value("Open roles read"), 9);
  assert.equal(value("Matching roles"), 6);
  const text = rows.map((row) => row[1]).join("\n");
  for (const line of honestLines) assert.ok(text.includes(line), line);
  assert.ok(text.includes("Tayo does not promise interviews or offers."));
  assert.ok(text.includes("Not included: Freelancer · projects and We Work Remotely."));
  assert.deepEqual(sheet.leftOut, ["Freelancer · projects", "We Work Remotely"]);
  assert.equal(companyHeaders(sheet.ask)[2], "Matching your target");

  const open = buildSheet(ask({ target: "", name: "", tracks: ["Software engineering"] }), [reading("Alpha", [])], readAt);
  const openRows = summaryRows(open);
  assert.equal(openRows.find((row) => row[0] === "Prepared for")[1], "Name not given");
  assert.match(openRows.find((row) => row[0] === "Target role")[1], /^None given/);
  assert.match(openRows.find((row) => row[0] === "Strong")[1], /^Needs a target role/);
  assert.equal(openRows.find((row) => row[0] === "Skills counted from your résumé")[1], "None");
  assert.equal(companyHeaders(open.ask)[2], "Matching your résumé");
});

test("the file is named for the day in India on which the boards were read", () => {
  assert.equal(sheetFileName(readAt), "Tayo-company-sheet-2026-11-28.xlsx");
  assert.equal(sheetFileName(Date.UTC(2026, 10, 28, 20, 0)), "Tayo-company-sheet-2026-11-29.xlsx");
});

test("the workbook opens as three sheets of plain text, numbers and links, with no formula anywhere", async () => {
  const sheet = fixture();
  sheet.roles[0].why = "x".repeat(700);
  sheet.roles[1].why = "bell\u0007 and null\u0000 removed";
  const bytes = await writeWorkbook(sheet);
  assert.ok(Buffer.isBuffer(bytes));
  assert.equal(bytes.subarray(0, 2).toString(), "PK");

  const book = new ExcelJS.Workbook();
  await book.xlsx.load(bytes);
  assert.equal(book.creator, "Tayo");
  assert.deepEqual(book.worksheets.map((item) => item.name), ["Summary", "Companies", "Matching roles"]);

  const companies = book.getWorksheet("Companies");
  const roles = book.getWorksheet("Matching roles");
  const header = (item) => item.getRow(1).values.slice(1);
  assert.deepEqual(header(companies), companyHeaders(sheet.ask));
  assert.deepEqual(header(roles), roleHeaders);
  assert.equal(companies.rowCount, 1 + sheet.companies.length);
  assert.equal(roles.rowCount, 1 + sheet.roles.length);
  for (const item of [companies, roles]) {
    assert.deepEqual([item.views[0].state, item.views[0].ySplit], ["frozen", 1]);
    assert.equal(item.getRow(1).getCell(1).font.bold, true);
    assert.equal(item.getRow(1).getCell(1).fill.fgColor.argb, "FF1B201E");
  }
  assert.equal(companies.autoFilter, "A1:I6");
  assert.equal(roles.autoFilter, "A1:H7");

  // Counts are numbers a person can sort and add; a link is a real link.
  assert.deepEqual(companies.getRow(2).values.slice(1, 6), ["Delta", 4, 4, 2, 1]);
  const link = (cell) => [cell.value.text, cell.value.hyperlink, cell.font.underline];
  assert.deepEqual(link(companies.getRow(2).getCell(8)), [
    "Open job board",
    "https://boards.greenhouse.io/delta",
    true,
  ]);
  assert.equal(companies.getRow(6).getCell(9).value, notReached);
  const formula = roles.getRow(4);
  assert.equal(formula.getCell(2).value, "=SUM(1,2) Software Engineer");
  assert.equal(formula.getCell(2).type, ExcelJS.ValueType.String);
  assert.deepEqual(link(formula.getCell(6)), [
    "Open posting",
    "https://jobs.example.com/x?a=1&b=2",
    true,
  ]);
  assert.equal(roles.getRow(2).getCell(5).value.length, 500);
  assert.equal(roles.getRow(3).getCell(5).value, "bell and null removed");
  // Applied? and Notes are the person's to fill in.
  assert.deepEqual([roles.getRow(2).getCell(7).value, roles.getRow(2).getCell(8).value], [null, null]);

  let cells = 0;
  for (const item of book.worksheets)
    item.eachRow((row) =>
      row.eachCell((cell) => {
        cells++;
        assert.notEqual(cell.type, ExcelJS.ValueType.Formula, item.name + " " + cell.address);
        assert.equal(cell.formula, undefined, item.name + " " + cell.address);
      }),
    );
  assert.ok(cells > 80);
  const summary = book.getWorksheet("Summary");
  assert.equal(summary.getRow(1).getCell(1).value, "Tayo company sheet");
  const said = [];
  summary.eachRow((row) => said.push(row.getCell(2).value));
  assert.ok(said.includes("Tayo does not promise interviews or offers."));
});

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });

test("only single employers are read: 47 boards, with the marketplace and the feed left out", () => {
  assert.equal(employerBoards.length, 47);
  assert.deepEqual(otherSources, ["Freelancer · projects", "We Work Remotely"]);
  assert.ok(!employerBoards.includes("freelancer") && !employerBoards.includes("wwr"));
  assert.equal(careersUrl("stripe"), "https://boards.greenhouse.io/stripe");
  assert.equal(careersUrl("spotify"), "https://jobs.lever.co/spotify");
  assert.equal(careersUrl("openai"), "https://jobs.ashbyhq.com/openai");
});

test("every board is asked once, each kind is read its own way, and a board that fails is only marked", async () => {
  const asked = [];
  const fetcher = async (url, init) => {
    asked.push([url, init]);
    if (url === "https://boards-api.greenhouse.io/v1/boards/stripe/jobs")
      return json({
        jobs: [
          { id: 1, title: " Software  Engineer ", absolute_url: "https://stripe.com/jobs/1", location: { name: "Bengaluru" } },
          { id: 2, title: "No link", absolute_url: "ftp://insecure.example/2" },
          { id: 3, title: "", absolute_url: "https://stripe.com/jobs/3" },
        ],
      });
    if (url === "https://api.lever.co/v0/postings/spotify?mode=json")
      return json([
        {
          id: "a",
          text: "Data Engineer",
          hostedUrl: "https://jobs.lever.co/spotify/a",
          categories: { location: "Remote" },
          descriptionPlain: "Pipelines in Python.",
          lists: [{ text: "You have", content: "<li>SQL</li>" }],
        },
      ]);
    if (url === "https://api.ashbyhq.com/posting-api/job-board/openai")
      return json({
        jobs: [
          { title: "Research Engineer", jobUrl: "https://jobs.ashbyhq.com/openai/1", location: "San Francisco", descriptionPlain: "PyTorch.", isListed: true },
          { title: "Hidden", jobUrl: "https://jobs.ashbyhq.com/openai/2", isListed: false },
        ],
      });
    if (url.includes("/boards/groww/")) return json({ error: "down" }, 503);
    if (url.includes("/boards/zscaler/")) throw new Error("socket closed");
    if (url.includes("/boards/airbnb/")) return new Response("not json", { status: 200 });
    if (url.includes("/boards/asana/"))
      return new Promise((_, reject) =>
        init.signal.addEventListener("abort", () => reject(init.signal.reason)),
      );
    return json(url.includes("lever") ? [] : { jobs: [] });
  };
  const started = Date.now();
  const readings = await readEmployerBoards({ fetcher, perBoard: 60, overall: 2000 });
  assert.ok(Date.now() - started < 1500, "a board that never answers is given up on its own deadline");
  assert.equal(readings.length, 47);
  assert.equal(asked.length, 47);
  assert.deepEqual(readings.map((item) => item.id), employerBoards);
  for (const [, init] of asked) {
    assert.equal(init.redirect, "error");
    assert.deepEqual(init.next, { revalidate: 300 });
    assert.ok(init.signal instanceof AbortSignal);
  }
  const by = Object.fromEntries(readings.map((item) => [item.id, item]));
  assert.deepEqual(by.stripe, {
    id: "stripe",
    name: "Stripe",
    type: "greenhouse",
    careers: "https://boards.greenhouse.io/stripe",
    openings: [{ role: "Software Engineer", location: "Bengaluru", url: "https://stripe.com/jobs/1" }],
  });
  assert.deepEqual(by.spotify.openings, [
    {
      role: "Data Engineer",
      location: "Remote",
      url: "https://jobs.lever.co/spotify/a",
      description: "Pipelines in Python. You have SQL",
    },
  ]);
  assert.deepEqual(by.openai.openings, [
    {
      role: "Research Engineer",
      location: "San Francisco",
      url: "https://jobs.ashbyhq.com/openai/1",
      description: "PyTorch.",
    },
  ]);
  for (const id of ["groww", "zscaler", "airbnb", "asana"]) assert.equal(by[id].openings, null, id);
  assert.deepEqual(by.figma.openings, []);
  assert.equal(by.figma.name, boards.figma.name);

  // The sheet built from that reading counts the four silent boards as not reached.
  const sheet = buildSheet(ask({ skills: ["Python"] }), readings, readAt);
  assert.equal(sheet.numbers.boardsRead, 43);
  assert.equal(sheet.numbers.boardsMissed, 4);
  assert.equal(sheet.numbers.openings, 3);
  assert.deepEqual(sheet.roles.map((row) => [row.company, row.match, row.why]), [
    ["Stripe", "Strong", "Title matches your target"],
    ["OpenAI", "Same field", "Same field as your target · title has engineer"],
    ["Spotify", "Same field", "Same field as your target · title has engineer · posting names Python"],
  ]);
});

test("when the overall deadline passes, the boards still waiting are marked and nothing throws", async () => {
  const fetcher = (url, init) =>
    url.includes("greenhouse")
      ? new Promise((_, reject) =>
          init.signal.addEventListener("abort", () => reject(init.signal.reason)),
        )
      : Promise.resolve(json(url.includes("lever") ? [] : { jobs: [] }));
  const readings = await readEmployerBoards({ fetcher, perBoard: 5000, overall: 80 });
  const silent = readings.filter((item) => item.openings === null);
  assert.equal(silent.length, employerBoards.filter((id) => boards[id].type === "greenhouse").length);
  assert.ok(silent.every((item) => item.type === "greenhouse"));
});
