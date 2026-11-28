import test from "node:test";
import assert from "node:assert/strict";
import {
  noticeBuyout,
  resignation,
  exitChecklist,
} from "../src/lib/studio/exit.ts";
import {
  emptyWorkspace,
  findSkills,
  matchesTerms,
  updateApplication,
  outcomes,
  evidence,
  guideNotes,
  match,
  offerCash,
  letter,
  prepGuide,
  rankedEvidence,
  validWorkspace,
  safeUrl,
  trackFor,
} from "../src/lib/studio/model.ts";

const work = {
  ...emptyWorkspace,
  name: "Test Candidate",
  source:
    "Built a React and TypeScript service for curriculum teams.\nUsed SQL to reconcile payroll reports.",
};
const job = {
  id: "posting",
  role: "Software Engineer",
  company: "Example Co",
  location: "India",
  url: "https://example.org/jobs/1",
  description: "Build React, TypeScript and Python systems.",
};
const app = {
  ...job,
  stage: "Saved",
  cvVersion: "",
  savedAt: "2026-11-26",
  followUp: "",
};
test("keyword coverage uses known terms and keeps unknown experience out of letters", () => {
  assert.deepEqual(match(work.source, job.description), {
    found: ["TypeScript", "React"],
    gaps: ["Python"],
    total: 3,
    coverage: 67,
  });
  assert.equal(match(work.source, "specialist").coverage, null);
  assert.ok(!letter(work, job, "cover").includes("Python"));
  assert.ok(
    letter(work, job, "referral").includes(
      rankedEvidence(work.source, job.description)[0],
    ),
  );
});
test("token boundaries distinguish Java from JavaScript and correctly support C++ and C#", () => {
  assert.deepEqual(findSkills("I use JavaScript, C++ and C#."), [
    "JavaScript",
    "C++",
    "C#",
  ]);
  assert.deepEqual(findSkills("reaction"), []);
  for (const { excerpt } of evidence(work.source))
    assert.ok(work.source.includes(excerpt));
});
test("guide carries correct employer, DSA, source examples and study gaps", () => {
  const guide = prepGuide(work, job);
  for (const text of [
    job.company,
    "DSA",
    "Python",
    "Built a React",
    "30 / 60 / 90",
  ])
    assert.ok(guide.includes(text), text);
  assert.equal(trackFor("Audit Associate").name, "Consulting and finance");
});
test("a candidate's own notes and stories can be added to a guide without the rest", () => {
  const story = {
    id: "s1",
    title: "Payroll migration",
    situation: "Two ledgers disagreed.",
    task: "Reconcile them.",
    action: "Wrote SQL checks.",
    result: "Closed the month on time.",
  };
  const research = {
    interviewer: "Mira",
    source: "javascript:alert(1)",
    notes: "Asked about payments.",
  };
  const notes = guideNotes({ ...work, stories: [story] }, research);
  assert.equal(
    notes,
    "\nYour public research\nMira\nAsked about payments.\n\nSTAR story bank\nPayroll migration\nSituation — Two ledgers disagreed.\nTask — Reconcile them.\nAction — Wrote SQL checks.\nResult — Closed the month on time.",
  );
  const guide = prepGuide({ ...work, stories: [story] }, job, research);
  for (const line of notes.split("\n")) assert.ok(guide.includes(line), line);
  assert.equal(guideNotes(work), "");
  assert.ok(!guideNotes(work, research).includes("STAR"));
});
test("restores valid snapshots and rejects malformed or unsafe job records", () => {
  assert.ok(validWorkspace({ ...work, applications: [app] }));
  assert.equal(validWorkspace({ ...work, stories: [{}] }), false);
  assert.equal(
    validWorkspace({
      ...work,
      applications: [{ ...app, url: "javascript:alert(1)" }],
    }),
    false,
  );
  assert.equal(
    validWorkspace({ ...work, applications: [{ ...app, stage: "Hired" }] }),
    false,
  );
  assert.equal(validWorkspace({ ...work, source: "x".repeat(60001) }), false);
  assert.equal(
    validWorkspace({
      ...work,
      applications: [{ ...app, drafts: { cover: { malformed: true } } }],
    }),
    false,
  );
  assert.equal(safeUrl("https://user:password@example.org"), "");
  const marked = { ...app, drafts: { cover: "Hello" }, claudeDrafts: ["cover"] };
  assert.ok(validWorkspace({ ...work, applications: [marked] }));
  for (const claudeDrafts of [{ cover: true }, ["poem"], "cover", [1]])
    assert.equal(
      validWorkspace({ ...work, applications: [{ ...app, claudeDrafts }] }),
      false,
    );
});
test("offer cash excludes equity and bounds the payout", () => {
  assert.equal(offerCash(1000000, 200000, 100000, 50), 1200000);
  assert.equal(offerCash(100, 50, 0, 130), 150);
});
test("buyout uses only confirmed days and rate and preserves zero", () => {
  assert.equal(noticeBuyout("12", "1500.25"), 18003);
  assert.equal(noticeBuyout("0", "1500"), 0);
  for (const [days, rate] of [
    ["", "100"],
    ["30", ""],
    ["-1", "100"],
    ["1.5", "100"],
    ["30", "NaN"],
  ])
    assert.equal(noticeBuyout(days, rate), null);
});
test("resignation draft reflects named employer and proposed date only", () => {
  const draft = resignation(
    "Test Candidate",
    "Example Team",
    "Mira",
    "2027-02-10",
  );
  assert.match(draft, /Dear Mira/);
  assert.match(draft, /Example Team/);
  assert.match(draft, /proposed last working day is 10 February 2027/);
  assert.match(
    resignation("", "", "", ""),
    /Please confirm my last working day/,
  );
  assert.deepEqual(
    exitChecklist.map((g) => g.category),
    ["Background verification", "Portfolio"],
  );
});
test("callbacks survive later rejection and group by CV version or channel", () => {
  const submitted = {
    ...app,
    cvVersion: "v1",
    channel: "Naukri",
    stage: "Applied",
  };
  const advanced = updateApplication(submitted, { stage: "Interview" });
  const rejected = updateApplication(advanced, { stage: "Rejected" });
  const rows = [{ ...app, id: "unsubmitted" }, submitted, rejected];
  assert.deepEqual(outcomes(rows, "cvVersion"), [
    { name: "v1", submitted: 2, callbacks: 1, rate: 50 },
  ]);
  assert.deepEqual(outcomes(rows, "channel"), [
    { name: "Naukri", submitted: 2, callbacks: 1, rate: 50 },
  ]);
  assert.ok(validWorkspace({ ...work, applications: [rejected] }));
});
test("Indian posting filters exclude missing terms and accept zero-day notice", () => {
  const known = { location: "Bengaluru", ctcLpa: 22.5, noticeDays: 30 };
  assert.ok(matchesTerms(known, "22", "30", "bengal"));
  assert.equal(matchesTerms(known, "23", "", ""), false);
  assert.equal(matchesTerms(known, "", "45", ""), false);
  assert.equal(matchesTerms({ location: "Delhi" }, "0", "0", ""), false);
  assert.ok(matchesTerms({ location: "Delhi", noticeDays: 0 }, "", "0", ""));
});

test("an employer's http posting link is raised to https, and nothing else is let through", async () => {
  const { postingUrl } = await import("../src/lib/studio/model.ts");
  assert.equal(postingUrl("http://www.example.com/about/careers?gh_jid=8402025"), "https://www.example.com/about/careers?gh_jid=8402025");
  assert.equal(postingUrl(" HTTP://Example.com/a "), "https://example.com/a");
  assert.equal(postingUrl("https://jobs.example.com/1"), "https://jobs.example.com/1");
  for (const bad of [undefined, null, 7, "", "javascript:alert(1)", "ftp://example.com/x", "http://user:pass@example.com/", "not a url"])
    assert.equal(postingUrl(bad), "", String(bad));
});

test("the site's public address prefers the production domain to one deployment's address", async () => {
  const { siteUrl } = await import("../src/lib/site.ts");
  assert.equal(siteUrl({}), "http://localhost:3000");
  assert.equal(siteUrl({ VERCEL_URL: "tayo-abc123-team.vercel.app" }), "https://tayo-abc123-team.vercel.app");
  assert.equal(siteUrl({ VERCEL_URL: "tayo-abc123-team.vercel.app", VERCEL_PROJECT_PRODUCTION_URL: "tayo.example.app" }), "https://tayo.example.app");
  assert.equal(siteUrl({ TAYO_APP_ORIGIN: "https://tayo.example/app", VERCEL_PROJECT_PRODUCTION_URL: "tayo.example.app" }), "https://tayo.example");
  assert.equal(siteUrl({ TAYO_APP_ORIGIN: "not a url", VERCEL_URL: "x.vercel.app" }), "https://x.vercel.app");
});
