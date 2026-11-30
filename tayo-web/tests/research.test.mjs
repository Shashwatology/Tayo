import test from "node:test";
import assert from "node:assert/strict";
import {
  hasAsk,
  isBoardAnswer,
  isSearchAnswer,
  loadJson,
  loadMessages,
  ownText,
  placeFilter,
  rankBoard,
  readBoard,
  readBody,
  readFilters,
  researchAsk,
  searchBoards,
  searchCap,
  titleFilter,
  titleWords,
} from "../src/lib/studio/research.ts";
import { AskError, readAsk, scoreOpening } from "../src/lib/studio/fit.ts";
import { employerBoards, titleReader } from "../src/lib/studio/boards.ts";
import { skillNames, trackNames } from "../src/lib/studio/model.ts";

const resume = `Asha Verma
asha@example.com | Bengaluru
Backend engineer
Experience
Software Engineer, Kirana Cloud, 2023 - 2026
- Built payment APIs in Python and FastAPI on AWS, with PostgreSQL and Redis.
- Wrote unit tests with pytest; deployed with Docker and Kubernetes.
Skills: Python, SQL, Go, Kafka, Terraform, Linux, Git`;

const ask = (fields = {}) => ({
  target: "Backend engineer",
  skills: ["Python", "SQL", "AWS", "Docker"],
  tracks: ["Software engineering"],
  ...fields,
});
const row = (id, role, description = "", department = "", company = "Acme") => ({
  job: {
    id: "acme/" + id,
    role,
    company,
    location: "Pune",
    url: "https://jobs.example.com/" + id,
    description,
  },
  department,
});
const titles = (jobs) => jobs.map((job) => job.role);
const reason = (jobs, role) => jobs.find((job) => job.role === role).fit;

test("what leaves the browser is a target role and known names, never the résumé text", () => {
  const sent = researchAsk({ source: resume, target: "  Backend   engineer " });
  assert.equal(sent.target, "Backend engineer");
  for (const name of ["Python", "SQL", "AWS", "Docker", "Kubernetes"])
    assert.ok(sent.skills.includes(name), name);
  assert.ok(sent.skills.every((name) => skillNames.includes(name)));
  assert.ok(sent.tracks.includes("Software engineering"));
  assert.ok(sent.tracks.every((name) => trackNames.includes(name)));
  assert.deepEqual(Object.keys(sent).sort(), ["skills", "target", "tracks"]);
  assert.doesNotMatch(JSON.stringify(sent), /Asha|Kirana|example\.com|unit tests/i);
  // The server takes it as it is: the same check the company sheet's ask goes through.
  const { target, skills, tracks } = readAsk(sent);
  assert.deepEqual({ target, skills, tracks }, sent);

  // Its limits are met here, so a long target or a long résumé never makes a request the server refuses.
  const everything = researchAsk({
    source: "Worked with " + skillNames.join(", ") + ".",
    target: "t".repeat(400),
  });
  assert.equal(everything.target.length, 150);
  assert.equal(everything.skills.length, 60);
  assert.doesNotThrow(() => readAsk(everything));

  const nothing = researchAsk({ source: "", target: "" });
  assert.deepEqual(nothing, { target: "", skills: [], tracks: [] });
  assert.equal(hasAsk(nothing), false);
  assert.equal(hasAsk({ ...nothing, target: "Teacher" }), true);
  assert.equal(hasAsk({ ...nothing, skills: ["SQL"] }), true);
});

test("the title box finds every word typed, in any order and inside longer words", () => {
  assert.deepEqual(titleWords("Backend  Engineer"), ["backend", "engineer"]);
  assert.deepEqual(titleWords("Head of Design"), ["head", "design"]);
  assert.deepEqual(titleWords("C++ developer, C++"), ["c++", "developer"]);
  assert.deepEqual(titleWords("  "), []);
  const typed = titleFilter("backend engineer");
  assert.ok(typed("Backend Engineer, Payments"));
  assert.ok(typed("Software Engineer, Backend"), "the order does not matter");
  assert.ok(typed("Senior BACKEND Engineering Manager"));
  assert.ok(!typed("Frontend Engineer"));
  assert.ok(!typed("Backend Developer"));
  // While a word is still being typed it already narrows the list.
  assert.ok(titleFilter("back engin")("Senior Backend Engineer"));
  assert.ok(titleFilter("eng")("Software Engineer"));
  assert.ok(titleFilter("devops")("Senior DevOps Engineer"));
  // A short word has to start a word of the title, or "AI engineer" would find every "Maintenance Engineer".
  const ai = titleFilter("AI engineer");
  assert.ok(ai("AI Engineer, Search") && ai("Staff Engineer (AI/ML)") && ai("Engineer, Applied-AI"));
  for (const title of ["Maintenance Engineer", "Training Engineer", "Retail Engineering Lead"]) assert.ok(!ai(title), title);
  assert.ok(titleFilter("ui designer")("UI/UX Designer") && !titleFilter("ui designer")("Recruiting Designer"));
  assert.ok(titleFilter("qa")("QA Engineer II") && titleFilter(".net")("Senior .NET Developer") && titleFilter("c++")("C++ Developer"));
  assert.ok(!titleFilter("ml")("HTML Developer") && !titleFilter("go")("Category Manager"));
  assert.ok(titleFilter("Head of Design")("Design Head"), "of is not looked for");
  // Nothing to look for passes everything, so a cleared box shows the whole board.
  for (const empty of ["", "   ", "of", "a"]) assert.ok(titleFilter(empty)("Chef"), empty);
});

test("the default filter is the target role, and it keeps every title the scorer calls a match", () => {
  const board = [
    "Backend Engineer",
    "Staff Backend Engineers (Platform)",
    "Software Engineer, Backend",
    "Engineering Manager, Backend Systems",
    "Backend Developer",
    "Frontend Engineer",
    "Internal Audit",
    "Content Intern",
    "Creative Illustrator",
  ];
  for (const target of ["Backend engineer", "Head of Design", "QA engineer", "C++ developer"]) {
    const { target: box } = researchAsk({ source: "", target });
    assert.equal(box, target, "the box opens holding the target role");
    const passes = titleFilter(box);
    for (const title of [...board, "Design Head", "Head of Product Design", "QA Engineer II", "Senior C++ Developer"])
      if (scoreOpening({ target, skills: [], tracks: [] }, { role: title }).score === 3)
        assert.ok(passes(title), target + " keeps " + title);
  }
  // Issue 14: with "Backend engineer" as the target, the unrelated openings are no longer what is listed first.
  const kept = board.filter(titleFilter("Backend engineer"));
  assert.deepEqual(kept, [
    "Backend Engineer",
    "Staff Backend Engineers (Platform)",
    "Software Engineer, Backend",
    "Engineering Manager, Backend Systems",
  ]);
  // A board with none of them says so: nothing passes, and the screen lists the rest instead.
  assert.deepEqual(["Internal Audit", "Content Intern", "Creative Illustrator"].filter(titleFilter("Backend engineer")), []);
});

test("one board is listed closest first, and each opening says why in plain words", () => {
  const ranked = rankBoard(ask(), [
    row(1, "Office Manager", "Keeps the office running."),
    row(2, "Data Analyst", "You will write SQL and Python every day, on AWS."),
    row(3, "Software Engineer, Platform", "Docker and AWS."),
    row(4, "Senior Backend Engineer", "Services in Python."),
    row(5, "Backend Engineer (Python)"),
    row(6, "Software Engineer, Billing"),
    row(7, "SQL Trainer"),
    row(8, "Recruiter", "", "People"),
  ]);
  assert.deepEqual(titles(ranked), [
    // The title holds the target role. A title that also names a skill of the résumé comes first.
    "Backend Engineer (Python)",
    "Senior Backend Engineer",
    // Same field. The titles are equally close, so the posting that names more of the résumé's skills leads.
    "Software Engineer, Platform",
    "Software Engineer, Billing",
    // Only skills are shared: the opening that names more of them leads, wherever it names them.
    "Data Analyst",
    "SQL Trainer",
    // Nothing found: the board's own order.
    "Office Manager",
    "Recruiter",
  ]);
  assert.deepEqual(
    ranked.map((job) => [job.fit.level, job.fit.why]),
    [
      [3, "Title matches your target · names Python"],
      [3, "Title matches your target · posting names Python"],
      [2, "Same field as your target · title has engineer · posting names 2 of your skills: AWS, Docker"],
      [2, "Same field as your target · title has engineer"],
      [1, "Posting names 3 of your skills: Python, SQL, AWS"],
      [1, "Title names SQL"],
      [0, ""],
      [0, ""],
    ],
  );
  for (const job of ranked) {
    // No percentage and no score: a reason is words, and counts only what was counted.
    assert.doesNotMatch(job.fit.why, /%|score|\d\.\d/i, job.role);
    assert.equal(job.description, "", "the list carries no posting text");
    assert.equal(job.company, "Acme");
    assert.match(job.id, /^acme\/\d$/);
    assert.equal("department" in job, false);
  }
  assert.ok(isBoardAnswer({ jobs: ranked }));
  assert.ok(isBoardAnswer(JSON.parse(JSON.stringify({ jobs: ranked, titlesOnly: true }))));
  for (const wrong of [null, {}, { jobs: "many" }, { jobs: [{ role: "Chef" }] }, { jobs: [{ ...ranked[0], fit: { level: 4, why: "" } }] }])
    assert.ok(!isBoardAnswer(wrong));
});

test("a long list of shared skills is counted, and only the first four are named", () => {
  const many = ask({ skills: ["Python", "SQL", "AWS", "Docker", "Kubernetes", "Git", "Linux"] });
  const [job] = rankBoard(many, [
    row(1, "Platform Lead", "Python, SQL, AWS, Docker, Kubernetes, Git and Linux are used daily."),
  ]);
  assert.equal(job.fit.level, 1);
  assert.equal(job.fit.why, "Posting names 7 of your skills: Python, SQL, AWS, Docker and 3 more");
});

test("a department counts as part of the posting, and the employer's own name is not a skill", () => {
  const security = ask({ target: "Teacher", skills: ["Security", "Observability"], tracks: [] });
  const ranked = rankBoard(security, [
    row(1, "Programme Lead", "", "Security"),
    row(2, "Account Executive", "Datadog is growing. Join Datadog.", "", "Datadog"),
    row(3, "Account Executive II", "You will sell monitoring to large customers.", "", "Datadog"),
    row(4, "Solutions Lead", "Join Grafana Labs to build Grafana Cloud.", "", "Grafana Labs"),
  ]);
  assert.deepEqual(reason(ranked, "Programme Lead"), { level: 1, why: "Posting names Security" });
  assert.deepEqual(reason(ranked, "Account Executive"), { level: 0, why: "" });
  assert.deepEqual(reason(ranked, "Account Executive II"), { level: 1, why: "Posting names Observability" });
  // Of a name in several words, the first word is the employer too.
  assert.deepEqual(reason(ranked, "Solutions Lead"), { level: 0, why: "" });
  // In a title as well: "GitLab" is not the skill Git.
  const git = rankBoard(ask({ skills: ["Git"] }), [row(1, "Backend Engineer, GitLab Orbit", "", "", "GitLab")]);
  assert.equal(git[0].fit.why, "Title matches your target");
  // A feed of many companies names the employer in each listing, and that name is left out the same way.
  const feed = rankBoard(ask({ target: "Teacher", skills: ["Git"], tracks: [] }), [
    { ...row(1, "GitLab: Customer Success Architect", "GitLab helps teams ship.", "", "We Work Remotely"), employer: "GitLab" },
    { ...row(2, "Acme: Release Manager", "You will keep our Git history tidy.", "", "We Work Remotely"), employer: "Acme" },
  ]);
  assert.deepEqual(feed.map((job) => [job.role, job.fit.why]), [
    ["Acme: Release Manager", "Posting names Git"],
    ["GitLab: Customer Success Architect", ""],
  ]);
  assert.equal("employer" in feed[0], false);
});

test("a sentence most postings of one employer repeat is not read as a requirement of the role", () => {
  const about = "Millions of companies use Paystream to accept payments and grow.";
  const variant = "Millions of companies — use Paystream to accept payments, and grow!";
  const texts = Array.from({ length: 10 }, (_, i) => (i % 2 ? about : variant) + " Role " + i + " is about hiring.");
  texts[3] += " You will build the payments ledger.";
  const own = ownText(texts);
  assert.equal(own.length, 10);
  assert.ok(own.every((text) => !/Millions of companies/.test(text)), "said with another dash, it is still the same sentence");
  assert.match(own[3], /You will build the payments ledger\./);
  assert.match(own[0], /Role 0 is about hiring\./);
  // Too few postings to tell what is repeated: they are read as they are.
  assert.deepEqual(ownText(texts.slice(0, 7)), texts.slice(0, 7));

  const pay = ask({ target: "Teacher", skills: ["Payments"], tracks: [] });
  const ranked = rankBoard(pay, texts.map((text, i) => row(i, "Role " + i, text, "", "Paystream")));
  assert.deepEqual(
    ranked.filter((job) => job.fit.level > 0).map((job) => [job.role, job.fit.why]),
    [["Role 3", "Posting names Payments"]],
  );
  assert.equal(ranked[0].role, "Role 3");
});

test("with nothing to rank by, a board stays in its own order and gives no reasons", () => {
  const plain = rankBoard({ target: "", skills: [], tracks: [] }, [
    row(1, "Backend Engineer", "Python."),
    row(2, "Chef"),
    row(3, "Data Analyst", "SQL."),
  ]);
  assert.deepEqual(titles(plain), ["Backend Engineer", "Chef", "Data Analyst"]);
  assert.ok(plain.every((job) => job.fit.level === 0 && job.fit.why === ""));
  // A target alone still orders by title. Without skills no posting text is looked at.
  const byTitle = rankBoard(ask({ skills: [] }), [
    row(1, "Chef", "Python and SQL."),
    row(2, "Backend Engineer"),
  ]);
  assert.deepEqual(byTitle.map((job) => [job.role, job.fit.why]), [
    ["Backend Engineer", "Title matches your target"],
    ["Chef", ""],
  ]);
  // Without a target, a field the résumé shows decides, and the reason says which.
  const byField = rankBoard(ask({ target: "", skills: [] }), [row(1, "Chef"), row(2, "Platform Developer")]);
  assert.deepEqual(byField.map((job) => [job.role, job.fit.why]), [
    ["Platform Developer", "In a field your résumé shows (Software engineering)"],
    ["Chef", ""],
  ]);
});

const reading = (id, name, openings) => ({
  id,
  name,
  type: "greenhouse",
  careers: "https://boards.greenhouse.io/" + id,
  openings,
});
const opening = (id, role, location = "") => ({
  id: String(id),
  role,
  location,
  url: "https://jobs.example.com/" + id,
});
const boards = () => [
  reading("alpha", "Alpha", [
    opening(1, "Backend Engineer", "San Francisco"),
    opening(2, "Backend Engineer (Python)", "Bengaluru"),
    opening(3, "Recruiter", "Remote - India"),
    opening(4, "Software Engineer, Data", "Bangalore, Karnataka"),
  ]),
  reading("bravo", "Bravo", null),
  reading("charlie", "Charlie", [
    opening(5, "Staff Backend Engineer", "London"),
    opening(6, "Technical Recruiter", "Pune"),
    opening(7, "SQL Analyst", "Gurgaon"),
    { role: "Backend Engineer, Tools", location: "Berlin", url: "https://jobs.example.com/no-id" },
  ]),
];

test("every employer at once: the typed title decides what is listed and the fit decides the order", () => {
  const found = searchBoards(ask(), { title: "Backend engineer", where: "" }, boards());
  assert.deepEqual(
    found.jobs.map((job) => [job.company, job.role, job.fit.level, job.fit.why]),
    [
      ["Alpha", "Backend Engineer (Python)", 3, "Title matches your target · names Python"],
      // Equally close: employers take turns.
      ["Alpha", "Backend Engineer", 3, "Title matches your target"],
      ["Charlie", "Staff Backend Engineer", 3, "Title matches your target"],
      ["Charlie", "Backend Engineer, Tools", 3, "Title matches your target"],
    ],
  );
  assert.equal(found.matching, 4);
  assert.equal(found.closest, false);
  assert.equal(found.openings, 8);
  assert.equal(found.boardsRead, 2);
  assert.equal(found.boards, 3);
  assert.deepEqual(found.missed, ["Bravo"]);
  // An opening is saved from this list as from one board: by its board and its id there.
  assert.deepEqual(found.jobs.map((job) => job.id), [
    "alpha/2",
    "alpha/1",
    "charlie/5",
    "https://jobs.example.com/no-id",
  ]);
  assert.ok(found.jobs.every((job) => job.description === "" && job.url.startsWith("https://")));
  assert.ok(isSearchAnswer({ ...found, readAt: 1 }));
  assert.ok(!isSearchAnswer(found), "an answer says when the boards were read");
});

test("without a typed title only openings that fit are listed; a typed title lists what it finds", () => {
  const fits = searchBoards(ask(), { title: "", where: "" }, boards());
  assert.deepEqual(
    fits.jobs.map((job) => [job.role, job.fit.level]),
    [
      ["Backend Engineer (Python)", 3],
      ["Backend Engineer", 3],
      ["Staff Backend Engineer", 3],
      ["Backend Engineer, Tools", 3],
      ["Software Engineer, Data", 2],
      ["SQL Analyst", 1],
    ],
  );
  assert.equal(fits.matching, 6);
  // A title outside the person's target is still found when typed. It has no reason, and says none.
  const typed = searchBoards(ask(), { title: "recruiter", where: "" }, boards());
  assert.deepEqual(typed.jobs.map((job) => [job.company, job.role, job.fit.level, job.fit.why]), [
    ["Alpha", "Recruiter", 0, ""],
    ["Charlie", "Technical Recruiter", 0, ""],
  ]);
  assert.equal(typed.closest, false);
  // A typed title nobody lists: the closest roles are given instead, and the answer says so.
  const none = searchBoards(ask(), { title: "zookeeper", where: "" }, boards());
  assert.equal(none.closest, true);
  assert.deepEqual(none.jobs.map((job) => job.role), fits.jobs.map((job) => job.role));
  // Nothing to rank by and nothing typed: nothing is listed.
  const empty = searchBoards({ target: "", skills: [], tracks: [] }, { title: "", where: "" }, boards());
  assert.deepEqual([empty.jobs, empty.matching, empty.closest], [[], 0, false]);
});

test("the location box reads a place as boards write it, in either spelling of a city", () => {
  const places = (where, title = "") =>
    searchBoards(ask(), { title, where }, boards()).jobs.map((job) => job.location);
  assert.deepEqual(places("india"), ["Bengaluru", "Bangalore, Karnataka", "Gurgaon"]);
  assert.deepEqual(places("India", "recruiter"), ["Remote - India", "Pune"]);
  assert.deepEqual(places("bengaluru"), ["Bengaluru", "Bangalore, Karnataka"]);
  assert.deepEqual(places("Bangalore"), ["Bengaluru", "Bangalore, Karnataka"]);
  assert.deepEqual(places("gurugram"), ["Gurgaon"]);
  assert.deepEqual(places("remote", "recruiter"), ["Remote - India"]);
  assert.deepEqual(places("lon"), ["London"]);
  assert.deepEqual(places("atlantis"), []);
  const inIndia = placeFilter(" india ");
  assert.ok(inIndia("Mumbai") && inIndia("Remote, India") && !inIndia("Indiana") && !inIndia("London"));
  assert.ok(placeFilter("")("anywhere") && placeFilter("  ")(""));
});

test("the list stops at its cap, the count stays true, and no employer fills it alone", () => {
  const many = [
    reading("wide", "Wide", Array.from({ length: 40 }, (_, i) => opening("w" + i, "Backend Engineer " + i))),
    reading("narrow", "Narrow", [opening("n0", "Backend Engineer A"), opening("n1", "Backend Engineer B")]),
    reading("field", "Field", Array.from({ length: 5 }, (_, i) => opening("f" + i, "Software Developer " + i))),
  ];
  const found = searchBoards(ask(), { title: "", where: "" }, many, 6);
  assert.equal(found.matching, 47);
  assert.deepEqual(found.jobs.map((job) => job.company + " " + job.role), [
    "Wide Backend Engineer 0",
    "Narrow Backend Engineer A",
    "Wide Backend Engineer 1",
    "Narrow Backend Engineer B",
    "Wide Backend Engineer 2",
    "Wide Backend Engineer 3",
  ]);
  // A closer level is never cut to make room for a weaker one.
  assert.ok(found.jobs.every((job) => job.fit.level === 3));
  assert.equal(searchBoards(ask(), { title: "", where: "" }, many).jobs.length, 47);
  assert.equal(searchCap, 60);
  const big = [reading("wide", "Wide", Array.from({ length: 200 }, (_, i) => opening(i, "Backend Engineer " + i)))];
  assert.equal(searchBoards(ask(), { title: "", where: "" }, big).jobs.length, searchCap);
  // The employer's own name in a title is not one of the person's skills.
  const named = searchBoards(ask({ skills: ["Git"] }), { title: "", where: "" }, [
    reading("gitlab", "GitLab", [opening(1, "Backend Engineer, GitLab Orbit")]),
  ]);
  assert.equal(named.jobs[0].fit.why, "Title matches your target");
});

const refuses = (run, status, message) =>
  assert.throws(run, (error) => error instanceof AskError && error.status === status && message.test(error.message));
const request = (body, headers = {}) =>
  new Request("https://tayo.example/api/studio/search", { method: "POST", body, headers });

test("a request names a known employer and short boxes, and is small", async () => {
  assert.equal(readBoard({ board: "stripe" }), "stripe");
  assert.equal(readBoard({ board: "wwr" }), "wwr");
  for (const body of [{}, { board: "nowhere" }, { board: 7 }, { board: "constructor" }, null, "stripe", ["stripe"]])
    refuses(() => readBoard(body), 400, /Choose an available employer/);
  assert.deepEqual(readFilters({ title: "  Backend \t engineer ", where: " Pune " }), {
    title: "Backend engineer",
    where: "Pune",
  });
  assert.deepEqual(readFilters({}), { title: "", where: "" });
  assert.deepEqual(readFilters(null), { title: "", where: "" });
  refuses(() => readFilters({ title: 7 }), 400, /role title as text/);
  refuses(() => readFilters({ where: ["Pune"] }), 400, /location as text/);
  refuses(() => readFilters({ title: "t".repeat(151) }), 400, /role title under 150/);
  refuses(() => readFilters({ where: "w".repeat(81) }), 400, /location under 80/);

  assert.deepEqual(await readBody(request('{"board":"stripe","skills":["SQL"]}')), { board: "stripe", skills: ["SQL"] });
  await assert.rejects(readBody(request("{oops")), (error) => error instanceof AskError && /valid JSON/.test(error.message));
  await assert.rejects(
    readBody(request(JSON.stringify({ title: "x".repeat(20000) }))),
    (error) => error instanceof AskError && error.status === 413,
  );
  await assert.rejects(
    readBody(request("{}", { "content-length": "99999" })),
    (error) => error instanceof AskError && error.status === 413,
  );
  await assert.rejects(
    readBody(new Request("https://tayo.example/api/studio/search", { method: "POST" })),
    (error) => error instanceof AskError && /JSON body/.test(error.message),
  );
});

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });

test("the employer boards are read once for many searches, and again when the reading is old", async () => {
  let clock = 1_000_000;
  let asked = 0;
  let silent = [];
  const fetcher = async (url) => {
    asked++;
    if (silent.some((slug) => url.includes("/" + slug))) return json({ error: "down" }, 503);
    if (url.includes("/boards/stripe/"))
      return json({ jobs: [{ id: 7, title: "Backend Engineer", absolute_url: "https://stripe.com/jobs/7", location: { name: "Bengaluru" } }] });
    if (url.includes("/postings/spotify"))
      return json([{ id: "ab-1", text: "Data Engineer", hostedUrl: "https://jobs.lever.co/spotify/ab-1", categories: { location: "Remote" }, descriptionPlain: "Long posting text." }]);
    if (url.includes("/job-board/openai"))
      return json({ jobs: [{ title: "Research Engineer", jobUrl: "https://jobs.ashbyhq.com/openai/3f2a-9", location: "San Francisco", descriptionPlain: "Long posting text." }] });
    return json(url.includes("lever") ? [] : { jobs: [] });
  };
  const read = titleReader({ fetcher, now: () => clock, perBoard: 500, overall: 2000 });
  const [first, same] = await Promise.all([read(), read()]);
  assert.equal(asked, employerBoards.length, "two searches at once share one reading");
  assert.equal(first, same);
  assert.equal(first.readAt, 1_000_000);
  const by = Object.fromEntries(first.readings.map((item) => [item.id, item.openings]));
  // Titles, places, links and ids are kept. The posting text is not.
  assert.deepEqual(by.stripe, [{ role: "Backend Engineer", location: "Bengaluru", url: "https://stripe.com/jobs/7", id: "7" }]);
  assert.deepEqual(by.spotify, [{ role: "Data Engineer", location: "Remote", url: "https://jobs.lever.co/spotify/ab-1", id: "ab-1" }]);
  assert.deepEqual(by.openai, [{ role: "Research Engineer", location: "San Francisco", url: "https://jobs.ashbyhq.com/openai/3f2a-9", id: "3f2a-9" }]);
  const found = searchBoards(ask(), { title: "", where: "" }, first.readings);
  assert.deepEqual(found.jobs.map((job) => job.id), ["stripe/7", "spotify/ab-1", "openai/3f2a-9"]);

  clock += 299_000;
  assert.equal(await read(), first);
  assert.equal(asked, employerBoards.length, "inside five minutes the boards are not asked again");
  clock += 2_000;
  const second = await read();
  assert.equal(asked, employerBoards.length * 2);
  assert.equal(second.readAt, clock);

  // A reading with a board missing is used for a minute only, so the board gets another chance soon.
  silent = ["groww"];
  clock += 301_000;
  const partial = await read();
  assert.equal(partial.readings.find((item) => item.id === "groww").openings, null);
  clock += 59_000;
  assert.equal(await read(), partial);
  clock += 2_000;
  silent = [];
  const whole = await read();
  assert.notEqual(whole, partial);
  assert.deepEqual(whole.readings.find((item) => item.id === "groww").openings, []);

  // When no board answers, nothing is kept: the next search tries again at once.
  const dead = titleReader({ fetcher: async () => json({}, 503), now: () => clock, perBoard: 500, overall: 2000 });
  const nothing = await dead();
  assert.ok(nothing.readings.every((item) => item.openings === null));
  assert.notEqual(await dead(), nothing);
});

const never = (_url, init) =>
  new Promise((_, reject) =>
    init.signal.addEventListener("abort", () => reject(new DOMException("The user aborted a request.", "AbortError"))),
  );
const failedToFetch = () => Promise.reject(new TypeError("Failed to fetch"));

test("a request the screen has moved on from is never an error", async () => {
  // Superseded while it waits for the server: the person chose another employer.
  const leaving = new AbortController();
  const waiting = loadJson("/api/studio/jobs", {}, { signal: leaving.signal, fetcher: never });
  leaving.abort();
  assert.deepEqual(await waiting, { ok: false, aborted: true });
  // Already given up on before it starts: nothing is sent.
  let sent = 0;
  const gone = new AbortController();
  gone.abort();
  assert.deepEqual(
    await loadJson("/x", {}, { signal: gone.signal, fetcher: () => (sent++, failedToFetch()) }),
    { ok: false, aborted: true },
  );
  assert.equal(sent, 0);
  // Given up on during the pause before the second try: no second try, and still no error.
  const paused = new AbortController();
  let tries = 0;
  const pausing = loadJson("/x", {}, {
    signal: paused.signal,
    wait: 10_000,
    fetcher: () => (tries++, setTimeout(() => paused.abort(), 5), failedToFetch()),
  });
  assert.deepEqual(await pausing, { ok: false, aborted: true });
  assert.equal(tries, 1);
});

test("a network failure is tried once more, then said in plain words with nothing of the browser's own", async () => {
  // The first request to a server that was asleep is dropped; the second gets through. The person sees nothing.
  let calls = 0;
  const recovered = await loadJson("/api/studio/jobs", {}, {
    wait: 1,
    fetcher: () => (calls++ ? Promise.resolve(json({ jobs: [] })) : failedToFetch()),
    valid: isBoardAnswer,
  });
  assert.deepEqual(recovered, { ok: true, data: { jobs: [] } });
  assert.equal(calls, 2);

  calls = 0;
  const down = await loadJson("/x", {}, { wait: 1, fetcher: () => (calls++, failedToFetch()) });
  assert.deepEqual(down, { ok: false, aborted: false, message: loadMessages.network });
  assert.equal(calls, 2, "one automatic retry, not more");
  assert.doesNotMatch(down.message, /Failed to fetch|TypeError|NetworkError/);

  // An answer from the server is the server's own sentence, and is not asked for again.
  calls = 0;
  const refused = await loadJson("/x", {}, {
    wait: 1,
    fetcher: () => (calls++, Promise.resolve(json({ error: "The employer board could not be reached. Retry or add a posting manually." }, 502))),
  });
  assert.equal(refused.message, "The employer board could not be reached. Retry or add a posting manually.");
  assert.equal(calls, 1);

  const page = (status) => () => Promise.resolve(new Response("<html>Bad gateway</html>", { status }));
  assert.equal((await loadJson("/x", {}, { fetcher: page(502) })).message, loadMessages.refused);
  assert.equal((await loadJson("/x", {}, { fetcher: page(200) })).message, loadMessages.unreadable);
  assert.equal((await loadJson("/x", {}, { fetcher: () => Promise.resolve(json({ error: 7 }, 500)) })).message, loadMessages.refused);
  assert.equal(
    (await loadJson("/x", {}, { fetcher: () => Promise.resolve(json({ jobs: "many" })), valid: isBoardAnswer })).message,
    loadMessages.unreadable,
  );

  // Too slow is said as too slow, and is not tried again by itself.
  calls = 0;
  const slow = await loadJson("/x", {}, { timeout: 20, wait: 1, fetcher: (url, init) => (calls++, never(url, init)) });
  assert.deepEqual(slow, { ok: false, aborted: false, message: loadMessages.slow });
  assert.equal(calls, 1);
  for (const text of Object.values(loadMessages)) assert.match(text, /^[A-Z].*\.$/);
});
