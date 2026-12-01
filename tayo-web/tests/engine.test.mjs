// The matching engine against the reviewer's test of 29 November 2026: one backend CV, three postings.
// Each test names the finding it answers.
import test from "node:test";
import assert from "node:assert/strict";
import {
  findSkills,
  shownSkills,
  skillNames,
  vocabularyProblems,
} from "../src/lib/studio/skills.ts";
import { evidenceLines, parseResume } from "../src/lib/studio/resume.ts";
import {
  directions,
  emptyWorkspace,
  evidence,
  fitNotes,
  letter,
  match,
  prepGuide,
  prepPlan,
  rankedEvidence,
  resumeDraft,
  trackFor,
  unknownTerms,
} from "../src/lib/studio/model.ts";
import { cv, strong, partial, mismatch } from "./fixtures/review.mjs";

const work = { ...emptyWorkspace, source: cv, target: "Backend engineer" };
const posting = (job) => job.role + " " + job.description;
const score = (job) => match(cv, posting(job), job.company);
const on = new Date("2026-11-30T00:00:00Z");

test("the vocabulary is consistent and far larger than the ten skills it used to find here", () => {
  assert.deepEqual(vocabularyProblems(), []);
  assert.ok(skillNames.length >= 180, String(skillNames.length));
  for (const known of ["FastAPI", "Django", "PostgreSQL", "Redis", "Terraform", "Spark", "Kafka", "Airflow", "Snowflake", "dbt", "Payments"])
    assert.ok(skillNames.includes(known), known);
});

test("a spelling is a whole term: nothing is found inside another word or in the wrong sense", () => {
  const none = (text) => assert.deepEqual(findSkills(text), [], text);
  none("reaction");
  none("Go to the store");
  none("R&D lab");
  none("the rest of the team");
  none("Active TS/SCI clearance");
  none("500 ml of water");
  none("at the helm");
  none("CRUD operations");
  none("writing tests for the parser");
  assert.deepEqual(findSkills("Linux servers"), ["Linux"], "no ux in Linux");
  assert.deepEqual(findSkills("usability testing with five users"), ["User research"], "not software testing");
  assert.deepEqual(findSkills("design APIs for partners"), ["APIs"], "the verb is not a design skill");
  assert.deepEqual(findSkills("pytest fixtures"), ["Pytest"]);
  assert.deepEqual(findSkills("regression tests"), []);
  assert.deepEqual(findSkills("linear regression"), ["Statistics"]);
  assert.deepEqual(findSkills("audit logs"), []);
  assert.deepEqual(findSkills("statutory audit"), ["Audit"]);
  assert.deepEqual(findSkills("Postgres and k8s"), ["PostgreSQL", "Kubernetes"], "synonyms");
  assert.deepEqual(findSkills("Python, Go, Rust"), ["Python", "Go", "Rust"]);
  assert.deepEqual(findSkills("experience in C and Python"), ["Python", "C"]);
  assert.deepEqual(findSkills("React/TS"), ["TypeScript", "React"]);
  assert.deepEqual(findSkills("Node.js services"), ["Node.js"], "the .js is not a second skill");
  assert.deepEqual(findSkills("Spark, Kafka, Airflow, Snowflake and dbt"), ["Kafka", "Spark", "Airflow", "dbt", "Snowflake"]);
});

test("a résumé is credited with what its skills imply, a posting is read literally", () => {
  const shown = shownSkills("FastAPI, PostgreSQL, pytest");
  for (const implied of ["Python", "APIs", "Backend", "SQL", "Databases", "Testing"])
    assert.ok(shown.has(implied), implied);
  assert.deepEqual(findSkills("FastAPI, PostgreSQL, pytest"), ["FastAPI", "PostgreSQL", "Pytest"]);
});

test("the résumé is read into name, contact, jobs with employers and dates, education and skills", () => {
  const parsed = parseResume(cv, on);
  assert.equal(parsed.name, "Meera Iyer");
  assert.equal(parsed.headline, "Backend engineer");
  assert.equal(parsed.location, "Pune");
  assert.match(parsed.contact, /meera\.iyer@example\.test/);
  assert.deepEqual(parsed.education, ["B.Tech, Computer Science — College of Engineering Pune, 2022"]);
  assert.equal(parsed.skills.length, 1);
  assert.deepEqual(
    parsed.roles.map(({ title, employer, dates, bullets }) => [title, employer, dates, bullets.length]),
    [
      ["Senior Backend Engineer", "Paywell", "Jan 2025 – Present", 3],
      ["Backend Engineer", "Kirana Cloud", "Dec 2022 – Dec 2024", 2],
    ],
  );
  assert.equal(parsed.years, 4);
  assert.equal(evidenceLines(parsed).length, 5);
});

test("the backend role still scores high, and its only gap is a real one", () => {
  const result = score(strong);
  assert.ok(result.coverage >= 85, String(result.coverage));
  assert.deepEqual(result.gaps, ["CI/CD"]);
  for (const skill of ["FastAPI", "Django", "PostgreSQL", "Redis", "Payments"])
    assert.ok(result.found.includes(skill), skill);
});

test("the data role no longer scores 83%: Spark, Kafka, Airflow, Snowflake and dbt are gaps", () => {
  const result = score(partial);
  assert.ok(result.coverage <= 35, String(result.coverage));
  for (const gap of ["Spark", "Kafka", "Airflow", "Snowflake", "dbt", "Tableau"])
    assert.ok(result.gaps.includes(gap), gap);
  assert.deepEqual(result.found, ["Python", "SQL"]);
  assert.ok(!result.found.includes("Analytics") && !result.gaps.includes("Analytics"), "the employer's name is not a requirement");
});

test("the designer role scores low, and usability testing is not matched by pytest", () => {
  const result = score(mismatch);
  assert.ok(result.coverage <= 25, String(result.coverage));
  assert.deepEqual(result.found, ["Linux"]);
  assert.ok(!result.found.includes("Testing") && !result.gaps.includes("Testing"));
  assert.ok(result.gaps.includes("User research") && result.gaps.includes("Figma"));
});

test("terms Tayo does not know are reported, not silently dropped, and never counted", () => {
  const terms = (job) => unknownTerms(posting(job).replaceAll(job.company, " "), job.role + " " + job.location);
  assert.deepEqual(terms(partial), ["Temporal"]);
  assert.deepEqual(terms(strong), [], "CI/CD is known, so CI and CD are not left over");
  assert.deepEqual(terms(mismatch), [], "a verb that starts a sentence is not a tool");
  assert.deepEqual(unknownTerms("Experience with Flink, ClickHouse and Kafka"), ["ClickHouse"]);
  assert.deepEqual(unknownTerms("We are a friendly team in Pune."), []);
  assert.equal(score(partial).total, 11, "the unknown term is not in the count");
});

test("evidence is work done: never the name, the contact line, the summary or the skills list", () => {
  const forbidden = [/meera\.iyer@/, /^Meera Iyer$/, /^Python, FastAPI/, /^Backend engineer with 4 years/];
  const quoted = [
    ...rankedEvidence(cv, posting(strong), strong.company),
    ...rankedEvidence(cv, posting(partial), partial.company),
    ...evidence(cv).map((item) => item.excerpt).filter((line) => !/^Python, FastAPI/.test(line)),
    ...directions(cv).flatMap((path) => path.lines),
  ];
  for (const line of quoted) for (const pattern of forbidden) assert.doesNotMatch(line, pattern);
  assert.match(rankedEvidence(cv, posting(strong), strong.company)[0], /2M UPI transactions a day/);
  assert.deepEqual(rankedEvidence(cv, posting(mismatch), mismatch.company), [], "nothing relevant, so nothing is quoted");
});

test("the letter's example is an achievement with a number, not the skills list", () => {
  for (const kind of ["cover", "referral", "follow-up"]) {
    const text = letter(work, strong, kind);
    assert.match(text, /A relevant example from my résumé:\nBuilt the UPI collections service .* cutting manual review by 70%\./, kind);
    assert.doesNotMatch(text, /Python, FastAPI, Django, PostgreSQL/, kind);
  }
  assert.doesNotMatch(letter(work, mismatch, "cover"), /relevant example/);
});

test("skill citations prefer a line of work, and an employer's name is not a skill", () => {
  const cited = Object.fromEntries(evidence(cv).map((item) => [item.name, item.excerpt]));
  assert.match(cited.Python, /^Built the UPI collections service/);
  assert.match(cited.Docker, /^Python, FastAPI/, "only listed, so the list is all there is to cite");
  assert.equal(cited.Cloud, undefined, "Kirana Cloud is an employer");
  assert.equal(cited.Analytics, undefined);
});

test("career paths come from titles and named skills, cite work, and fit the task to the skills", () => {
  const paths = directions(cv);
  assert.deepEqual(paths.map((path) => path.track.name), ["Software engineering"], "no design path from the ux in Linux, no data path from SQL alone");
  assert.match(paths[0].lines[0], /2M UPI transactions a day/);
  assert.match(paths[0].task, /^Build a small service with FastAPI, PostgreSQL, Redis:/);
  assert.doesNotMatch(paths[0].task, /hash-map/);
  assert.deepEqual(directions("Asha Rao\nasha@example.test"), []);
  const designer = directions("Lead Product Designer, Studio North\n2021 – 2024\n- Ran usability testing with 40 users and rebuilt onboarding in Figma, lifting activation by 12%.");
  assert.deepEqual(designer.map((path) => path.track.name), ["Product and design"]);
});

test("a title is placed by its most telling word", () => {
  const field = (title) => trackFor(title).name;
  assert.equal(field("Data Engineer"), "Data and analytics");
  assert.equal(field("Senior Backend Engineer, Payments"), "Software engineering");
  assert.equal(field("Senior Product Designer"), "Product and design");
  assert.equal(field("Financial Analyst"), "Consulting and finance");
  assert.equal(field("Audit Associate"), "Consulting and finance");
  assert.equal(field("Account Executive"), "Growth and sales");
  assert.equal(field("Product Engineer"), "Software engineering");
  assert.equal(field("Linux Administrator"), "Role-specific practice", "no ux in Linux");
});

test("the résumé designer starts from the résumé: name, contact, education, jobs, and the person's own skills", () => {
  const draft = resumeDraft(work, partial);
  assert.equal(draft.name, "Meera Iyer");
  assert.equal(draft.headline, "Backend engineer");
  assert.equal(draft.contact, "Pune · meera.iyer@example.test");
  assert.equal(draft.education, "B.Tech, Computer Science — College of Engineering Pune, 2022");
  assert.match(draft.experience, /^Senior Backend Engineer, Paywell · Jan 2025 – Present\n• /);
  assert.match(draft.experience, /\n\nBackend Engineer, Kirana Cloud · Dec 2022 – Dec 2024\n• /);
  assert.doesNotMatch(draft.experience, /^Python, FastAPI|Backend engineer with 4 years/m, "no skills list or summary under experience");
  for (const kept of ["FastAPI", "PostgreSQL", "Redis"]) assert.ok(draft.skills.includes(kept), kept);
  assert.doesNotMatch(draft.skills, /Analytics/, "nothing taken from the employer's name");
  assert.equal(resumeDraft({ ...work, name: "M. Iyer" }).name, "M. Iyer", "a name the person typed wins");
});

test("interview preparation is about the role: payments and system design for a senior payments job", () => {
  const plan = prepPlan(cv, strong);
  assert.equal(plan.round, "System design and technical depth");
  assert.equal(plan.domain, "payments");
  assert.match(plan.prompts.join("\n"), /charged twice after a timeout/);
  assert.match(plan.exercise, /ledger/);
  assert.match(plan.plan[0], /^30: Learn the money flows/);
  const guide = prepGuide(work, strong);
  assert.doesNotMatch(guide, /Practise Design|hash-map|breadth-first/);
  assert.match(guide, /Practise CI\/CD/);
});

test("study priorities for the data role are the real gaps, with the unknown term named", () => {
  const guide = prepGuide(work, partial);
  for (const gap of ["Spark", "Kafka", "Airflow", "Snowflake", "dbt"])
    assert.match(guide, new RegExp("Practise " + gap + " and create"), gap);
  assert.match(guide, /Tayo does not know these terms from the posting, so read up on them yourself: Temporal\./);
  assert.equal(prepPlan(cv, partial).domain, "data pipelines");
});

test("years and place are noted only when both sides state them", () => {
  const closed = cv.replace("Jan 2025 – Present", "Jan 2025 – Nov 2026");
  assert.deepEqual(fitNotes(closed, strong), [], "4+ years asked, about 4 shown, same city");
  assert.deepEqual(fitNotes(closed, partial), [
    "The posting asks for 6+ years. The dated jobs in your résumé add up to about 4.",
    "The role is in Bengaluru. Your résumé gives Pune.",
  ]);
  assert.deepEqual(fitNotes(closed, mismatch), ["The posting asks for 5+ years. The dated jobs in your résumé add up to about 4."], "remote has no place to compare");
  assert.deepEqual(fitNotes("Built things.", partial), []);
});

test("a senior or entry-level title is weighed against the dated years when the posting names no number", () => {
  const closed = cv.replace("Jan 2025 – Present", "Jan 2025 – Nov 2026");
  const bare = { ...strong, description: strong.description.replace("- 4+ years building backend services in Python\n", "") };
  assert.doesNotMatch(bare.description, /years/);
  assert.deepEqual(fitNotes(closed, bare), [
    "The title says senior and the posting gives no number of years. Tayo reads senior as five years or more; the dated jobs in your résumé add up to about 4.",
  ]);
  assert.deepEqual(fitNotes(closed, strong), [], "the posting's own number comes first");
  assert.deepEqual(fitNotes(closed, { ...bare, role: "Staff Engineer, Payments" }), [
    "The title says staff and the posting gives no number of years. Tayo reads staff or principal as eight years or more; the dated jobs in your résumé add up to about 4.",
  ]);
  assert.deepEqual(fitNotes(closed, { ...bare, role: "Backend Engineer, Payments" }), [], "a title with no level says nothing");
  assert.deepEqual(fitNotes(closed, { ...bare, role: "Engineer, Seniors Care Platform" }), [], "senior is a whole word in the title");
  assert.deepEqual(fitNotes(closed, { ...bare, role: "Staff Accountant" }), [], "staff is a level only before a craft such as engineer");
  assert.deepEqual(fitNotes(closed, { ...bare, role: "Lead Generation Specialist" }), [], "a lead to be generated is not a level");
  assert.match(fitNotes(closed, { ...bare, role: "Sr. Data Scientist" })[0], /^The title says senior and /);
  const long = closed.replace("Dec 2022 – Dec 2024", "Dec 2018 – Dec 2024").replace("with 4 years", "with 8 years");
  assert.deepEqual(fitNotes(long, bare), [], "about 8 years: a senior title is no surprise");
  assert.deepEqual(fitNotes(long, { ...bare, role: "Graduate Engineer Trainee" }), [
    "The title is an entry-level one. The dated jobs in your résumé add up to about 8 years.",
  ]);
  assert.deepEqual(fitNotes(closed, { ...bare, role: "Software Engineering Intern" }), [], "under five years an entry-level title is no surprise either");
  assert.deepEqual(fitNotes("Built things.", bare), [], "no dated jobs: nothing to weigh the title against");
});

test("what a posting says about visas and the right to work is passed on, with the résumé's own line when it has one", () => {
  const closed = cv.replace("Jan 2025 – Present", "Jan 2025 – Nov 2026");
  const job = (text) => ({ ...strong, description: strong.description + "\n" + text });
  assert.deepEqual(fitNotes(closed, job("We are unable to sponsor visas for this role.")), [
    "The posting says the employer does not sponsor visas.",
  ]);
  assert.deepEqual(fitNotes(closed, job("This role is not eligible for sponsorship.")), [
    "The posting says the employer does not sponsor visas.",
  ]);
  assert.deepEqual(fitNotes(closed, job("Visa sponsorship is available for the right person.")), [
    "The posting says visa sponsorship is available.",
  ]);
  assert.deepEqual(fitNotes(closed, job("You must be authorized to work in the United States.")), [
    "The posting asks that you already have the right to work in the United States.",
  ]);
  assert.deepEqual(fitNotes(closed, job("Applicants need the right to work here from day one.")), [
    "The posting asks that you already have the right to work where the job is.",
  ]);
  assert.deepEqual(fitNotes(closed, job("You must be eligible to work in the UK without sponsorship.")), [
    "The posting says the employer does not sponsor visas and asks that you already have the right to work in the UK.",
  ]);
  const stated = closed.replace("\n\nSUMMARY", "\nWork authorisation: Indian citizen\n\nSUMMARY");
  assert.deepEqual(fitNotes(stated, job("No visa sponsorship.")), [
    "The posting says the employer does not sponsor visas. Your résumé says: “Work authorisation: Indian citizen”.",
  ]);
  assert.deepEqual(fitNotes(stated, strong), [], "a posting that says nothing gets no note");
  assert.deepEqual(fitNotes(closed, job("Our executive sponsor is the CTO, and Visa is one of our card networks.")), [], "a sponsor or a Visa that is not about work permits");
  const cards = closed.replace("Designed APIs for merchant onboarding", "Integrated Visa and Mastercard for merchant onboarding");
  assert.deepEqual(fitNotes(cards, job("No visa sponsorship.")), ["The posting says the employer does not sponsor visas."], "the card network in a résumé is not a visa");
});

test("a repository attached by the evidence check adds the statement as work, never the repository's name as a skill", () => {
  const attached =
    cv +
    "\nWrote the reconciliation job in Go.\nProject source: https://github.com/facebook/react\n" +
    "Own statement, not confirmed by Tayo: GitHub shows no commits by @meera on the default branch of facebook/react (checked on GitHub, 30 Nov 2026)\n";
  const names = evidence(attached).map((item) => item.name);
  assert.ok(names.includes("Go"), "the statement is the person's own line of work");
  assert.ok(!names.includes("React"), "facebook/react is a repository, not a skill");
  const parsed = parseResume(attached, on);
  assert.deepEqual(parsed.education, ["B.Tech, Computer Science — College of Engineering Pune, 2022"], "added after Education, but not education");
  assert.ok(evidenceLines(parsed).includes("Wrote the reconciliation job in Go."));
  for (const line of evidenceLines(parsed)) assert.doesNotMatch(line, /Project source|Own statement|checked on GitHub/);
  const confirmed = attached.replace(/Own statement[^\n]+/, "12 commits by @meera in facebook/react (checked on GitHub, 30 Nov 2026)");
  assert.ok(!evidence(confirmed).map((item) => item.name).includes("React"), "confirmed commits still do not make the repository's name a skill");
});

test("a résumé with no headings, and one a PDF broke across lines, are still read", () => {
  const plain = parseResume("Built a React and TypeScript service for curriculum teams.\nUsed SQL to reconcile payroll reports.", on);
  assert.equal(evidenceLines(plain).length, 2);
  assert.equal(plain.name, "");
  const wrapped = parseResume(
    "EXPERIENCE\nData Analyst, Northwind\n2021 - 2023\n• Built a churn model in Python that the retention team used to\nreach 3,000 customers a month.\n• Wrote the weekly SQL report.",
    on,
  );
  assert.deepEqual(wrapped.roles[0].bullets, [
    "Built a churn model in Python that the retention team used to reach 3,000 customers a month.",
    "Wrote the weekly SQL report.",
  ]);
  assert.equal(wrapped.years, 3);
  const inline = parseResume("Ravi Menon\nravi@example.test | +91 98765 43210\nSkills: Excel, Tableau, SQL, Power BI\nEducation: B.Com, 2021", on);
  assert.equal(inline.name, "Ravi Menon");
  assert.deepEqual(inline.education, ["B.Com, 2021"]);
  assert.equal(inline.skills.length, 1);
});
