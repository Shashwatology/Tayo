import test from "node:test";
import assert from "node:assert/strict";
import {
  checkEvidence,
  checkSummary,
  checkedDay,
  commitAnswer,
  evidenceBlock,
  evidenceLine,
  loginIn,
  ownStatement,
  readLogin,
  readRepository,
  repositoryAnswer,
} from "../src/lib/studio/github.ts";

// Every answer here is made up. Nothing in this file reaches GitHub.
const headers = (values = {}) => new Headers(values);
const respond = (status, body, extra = {}) =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...extra },
  });
const commit = (login, date) => ({
  sha: "7fd1a60b01f91b314f59955a4e4d4e80d8edf11d",
  author: { login },
  commit: { author: { name: "Someone", date } },
});
const link = (last) =>
  `<https://api.github.com/repositories/42/commits?author=asha-v&per_page=1&page=2>; rel="next", ` +
  `<https://api.github.com/repositories/42/commits?author=asha-v&per_page=1&page=${last}>; rel="last"`;
const limited = { message: "API rate limit exceeded for 203.0.113.7. (But here's the good news: Authenticated requests get a higher rate limit.)" };
const noon = Date.UTC(2026, 10, 30, 12);

test("a repository is named as owner/repository or by its address, and an account by its name", () => {
  assert.deepEqual(readRepository("kirana/ledger"), { owner: "kirana", repo: "ledger" });
  assert.deepEqual(readRepository("  https://github.com/Kirana/ledger-core/ "), { owner: "Kirana", repo: "ledger-core" });
  assert.deepEqual(readRepository("https://www.github.com/kirana/ledger.git"), { owner: "kirana", repo: "ledger" });
  assert.deepEqual(readRepository("https://github.com/kirana/ledger/tree/main/src"), { owner: "kirana", repo: "ledger" });
  assert.deepEqual(readRepository("kirana/site.github.io"), { owner: "kirana", repo: "site.github.io" });
  for (const bad of ["", "ledger", "kirana/", "/ledger", "kirana/ledger/extra", "http://github.com/kirana/ledger", "https://gitlab.com/kirana/ledger", "kirana/..", "-kirana/ledger", "kirana/led ger", "https://github.com/kirana"])
    assert.equal(readRepository(bad), null, bad);

  assert.equal(readLogin("asha-v"), "asha-v");
  assert.equal(readLogin(" @Asha-V "), "Asha-V");
  assert.equal(readLogin(""), "", "no account is allowed: the check then says nothing was checked");
  assert.equal(readLogin("   "), "");
  for (const bad of ["asha v", "-asha", "asha-", "asha--v", "asha@example.com", "a".repeat(40), "https://github.com/asha-v", "asha/ledger"])
    assert.equal(readLogin(bad), null, bad);

  // A résumé's link to a profile offers the account name. A link to a repository names its owner, who may be someone else.
  assert.equal(loginIn("Asha Verma\nasha@example.com | github.com/asha-v | Bengaluru"), "asha-v");
  assert.equal(loginIn("Profile: https://www.GitHub.com/Asha-V/."), "Asha-V");
  assert.equal(loginIn("Project source: https://github.com/kirana/ledger\nMore at github.com/asha-v"), "asha-v");
  for (const none of ["", "No links here.", "Project source: https://github.com/kirana/ledger", "api.github.com/users", "asha.github.com/site", "mygithub.com/asha-v"])
    assert.equal(loginIn(none), "", none);
  assert.equal(readLogin(loginIn("github.com/asha-v")), "asha-v");
});

test("commits found: the count is the last page GitHub names, and the newest commit gives the day", () => {
  assert.deepEqual(
    commitAnswer(200, [commit("asha-v", "2026-11-08T18:07:19Z")], headers({ link: link(66) })),
    { state: "counted", count: 66, latest: "2026-11-08T18:07:19Z" },
  );
  // One commit: GitHub still names a next page, and its last page is the first.
  assert.deepEqual(
    commitAnswer(200, [commit("asha-v", "2012-03-06T23:06:50Z")], headers({ link: link(1) })),
    { state: "counted", count: 1, latest: "2012-03-06T23:06:50Z" },
  );
  // No Link header at all: the page is everything there is.
  assert.deepEqual(commitAnswer(200, [commit("asha-v", "2025-01-02T03:04:05Z")], headers()), {
    state: "counted",
    count: 1,
    latest: "2025-01-02T03:04:05Z",
  });
  // A date that is not a date is left out, not guessed.
  assert.deepEqual(commitAnswer(200, [commit("asha-v", "yesterday")], headers({ link: link(3) })), {
    state: "counted",
    count: 3,
    latest: "",
  });
  assert.deepEqual(commitAnswer(200, [{ sha: "x" }], headers({ link: link(12) })).count, 12);
});

test("no commits, an empty repository, a missing one and a limit are told apart", () => {
  assert.deepEqual(commitAnswer(200, [], headers()), { state: "counted", count: 0, latest: "" });
  assert.deepEqual(commitAnswer(409, { message: "Git Repository is empty." }, headers()), { state: "empty" });
  assert.deepEqual(commitAnswer(404, { message: "Not Found" }, headers()), { state: "missing" });
  // The hourly limit, with the time GitHub says it starts again.
  assert.deepEqual(
    commitAnswer(403, limited, headers({ "x-ratelimit-remaining": "0", "x-ratelimit-reset": "1796047942" })),
    { state: "limited", resetAt: 1796047942000 },
  );
  assert.deepEqual(commitAnswer(429, {}, headers()), { state: "limited", resetAt: null });
  assert.deepEqual(commitAnswer(403, limited, headers()), { state: "limited", resetAt: null }, "known by its message alone");
  // A second kind of limit says how long to wait instead.
  assert.deepEqual(
    commitAnswer(403, { message: "You have exceeded a secondary rate limit." }, headers({ "retry-after": "60" }), noon),
    { state: "limited", resetAt: noon + 60_000 },
  );
  // A 403 that is not a limit is a repository GitHub does not show.
  assert.deepEqual(commitAnswer(403, { message: "Repository access blocked" }, headers({ "x-ratelimit-remaining": "41" })), { state: "missing" });
  assert.deepEqual(commitAnswer(451, {}, headers()), { state: "missing" });
  for (const [status, body] of [[500, {}], [502, null], [200, { message: "not a list" }], [200, null], [301, {}]])
    assert.deepEqual(commitAnswer(status, body, headers()), { state: "failed" }, String(status));
  // A count smaller than what is on the page cannot be right, so it is not used.
  assert.deepEqual(commitAnswer(200, [commit("a", "2026-01-01T00:00:00Z")], headers({ link: link(0) })), { state: "failed" });
});

test("a repository is read as GitHub names it now, and a private one is not shown", () => {
  assert.deepEqual(
    repositoryAnswer(200, { full_name: "kirana-labs/ledger", description: " Double-entry \n ledger ", language: "Go", private: false }, headers()),
    { state: "found", name: "kirana-labs/ledger", url: "https://github.com/kirana-labs/ledger", description: "Double-entry ledger", language: "Go" },
  );
  assert.deepEqual(
    repositoryAnswer(200, { full_name: "kirana/ledger", description: null, language: null }, headers()),
    { state: "found", name: "kirana/ledger", url: "https://github.com/kirana/ledger", description: "", language: "" },
  );
  assert.deepEqual(repositoryAnswer(200, { full_name: "kirana/ledger", private: true }, headers()), { state: "missing" });
  assert.deepEqual(repositoryAnswer(404, { message: "Not Found" }, headers()), { state: "missing" });
  assert.deepEqual(repositoryAnswer(403, limited, headers({ "x-ratelimit-remaining": "0", "x-ratelimit-reset": "1796047942" })), {
    state: "limited",
    resetAt: 1796047942000,
  });
  for (const body of [{}, { full_name: 7 }, { full_name: "../etc" }, null, "text"])
    assert.deepEqual(repositoryAnswer(200, body, headers()), { state: "failed" });
  assert.deepEqual(repositoryAnswer(500, {}, headers()), { state: "failed" });
});

/** A made-up GitHub: the repository's answer first, then the commits' answer. */
function github(repository, commits) {
  const asked = [];
  const fetcher = async (url, init) => {
    asked.push([url, init]);
    if (init.signal.aborted) throw new DOMException("Aborted", "AbortError");
    const answer = url.includes("/commits?") ? commits : repository;
    if (answer === "offline") throw new TypeError("Failed to fetch");
    if (answer === "silent")
      return new Promise((_, reject) =>
        init.signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError"))),
      );
    return answer();
  };
  return { asked, fetcher };
}
const ledger = () => respond(200, { full_name: "kirana-labs/ledger", description: "Double-entry ledger", language: "Go" });
const typed = { owner: "kirana", repo: "ledger" };
const options = (hub, more = {}) => ({ fetcher: hub.fetcher, now: () => noon, ...more });

test("a check asks about the repository, then about the account's commits in it, and saves the count", async () => {
  const hub = github(ledger, () => respond(200, [commit("asha-v", "2026-11-08T18:07:19Z")], { link: link(12) }));
  const check = await checkEvidence(typed, "asha-v", options(hub));
  assert.deepEqual(check, {
    repository: "kirana-labs/ledger",
    url: "https://github.com/kirana-labs/ledger",
    login: "asha-v",
    about: { name: "kirana-labs/ledger", url: "https://github.com/kirana-labs/ledger", description: "Double-entry ledger", language: "Go" },
    outcome: { kind: "commits", count: 12, latest: "2026-11-08T18:07:19Z" },
    checkedAt: noon,
  });
  assert.deepEqual(hub.asked.map(([url]) => url), [
    "https://api.github.com/repos/kirana/ledger",
    // The commits are asked for under the name GitHub gave, one to a page, for this account only.
    "https://api.github.com/repos/kirana-labs/ledger/commits?author=asha-v&per_page=1",
  ]);
  for (const [, init] of hub.asked) {
    assert.deepEqual(init.headers, { Accept: "application/vnd.github+json" });
    assert.equal(init.cache, "no-store");
    assert.equal("credentials" in init, false, "no sign-in and no token");
  }
  assert.equal(evidenceLine(check, "UTC"), "12 commits by @asha-v in kirana-labs/ledger (checked on GitHub, 30 Nov 2026)");
  assert.equal(
    evidenceBlock("  Wrote the reconciliation job. ", check, "UTC"),
    "Wrote the reconciliation job.\nProject source: https://github.com/kirana-labs/ledger\n12 commits by @asha-v in kirana-labs/ledger (checked on GitHub, 30 Nov 2026)",
  );
  assert.match(checkSummary(check), /^GitHub shows 12 commits by @asha-v in kirana-labs\/ledger, the latest on 8 Nov 2026\./);
  assert.match(checkSummary(check), /Tayo cannot check that the account is yours\.$/);

  const one = await checkEvidence(typed, "asha-v", options(github(ledger, () => respond(200, [commit("asha-v", "2024-05-01T00:00:00Z")]))));
  assert.equal(evidenceLine(one, "UTC"), "1 commit by @asha-v in kirana-labs/ledger (checked on GitHub, 30 Nov 2026)");
  const many = await checkEvidence(typed, "asha-v", options(github(ledger, () => respond(200, [commit("asha-v", "2024-05-01T00:00:00Z")], { link: link(1204) }))));
  assert.match(evidenceLine(many, "UTC"), /^1,204 commits by @asha-v /);
});

test("what could not be confirmed is saved as the person's own statement, and says why", async () => {
  const line = async (repository, commits, login = "asha-v") => {
    const hub = github(repository, commits);
    const check = await checkEvidence(typed, login, options(hub));
    return { check, hub, line: evidenceLine(check, "UTC") };
  };

  // The famous-repository case: the account has no commits there.
  const none = await line(ledger, () => respond(200, []));
  assert.deepEqual(none.check.outcome, { kind: "none" });
  assert.equal(none.line, "Own statement, not confirmed by Tayo: GitHub shows no commits by @asha-v on the default branch of kirana-labs/ledger (checked on GitHub, 30 Nov 2026)");
  assert.match(checkSummary(none.check), /open pull request, in a fork or under another account is not counted/);

  // No account given: the repository is read, and nothing is asked about commits.
  const anonymous = await line(ledger, () => assert.fail("no commits are asked for without an account"), "");
  assert.deepEqual(anonymous.check.outcome, { kind: "no-account" });
  assert.equal(anonymous.hub.asked.length, 1);
  assert.equal(anonymous.line, "Own statement, not confirmed by Tayo: no GitHub account was given to check against kirana-labs/ledger (30 Nov 2026)");

  // Private or missing: nothing about commits is asked, and the name stays as it was typed.
  const missing = await line(() => respond(404, { message: "Not Found" }), () => assert.fail("not asked"));
  assert.deepEqual(missing.check.outcome, { kind: "missing" });
  assert.equal(missing.check.about, null);
  assert.equal(missing.hub.asked.length, 1);
  assert.equal(missing.line, "Own statement, not confirmed by Tayo: GitHub shows no public repository at kirana/ledger (checked on GitHub, 30 Nov 2026)");
  assert.match(checkSummary(missing.check), /It may be private, or the name may be different\./);

  const empty = await line(ledger, () => respond(409, { message: "Git Repository is empty." }));
  assert.equal(empty.line, "Own statement, not confirmed by Tayo: GitHub shows no commits in kirana-labs/ledger (checked on GitHub, 30 Nov 2026)");

  // The hourly limit, on either question. The time it ends is told to the person, not written into the résumé.
  const reset = { "x-ratelimit-remaining": "0", "x-ratelimit-reset": String((noon + 25 * 60_000) / 1000) };
  const early = await line(() => respond(403, limited, reset), () => assert.fail("not asked"));
  assert.deepEqual(early.check.outcome, { kind: "limited", resetAt: noon + 25 * 60_000 });
  const late = await line(ledger, () => respond(403, limited, reset));
  assert.deepEqual(late.check.outcome, { kind: "limited", resetAt: noon + 25 * 60_000 });
  assert.equal(late.check.about.name, "kirana-labs/ledger");
  for (const limitedCheck of [early, late])
    assert.match(limitedCheck.line, /^Own statement, not confirmed by Tayo: GitHub could not be asked about kirana(-labs)?\/ledger \(30 Nov 2026\)$/);
  assert.match(
    checkSummary(late.check, (at) => "T+" + (at - noon) / 60_000 + "min"),
    /^GitHub’s public limit for this network is used up: it allows sixty requests an hour without signing in\. Check again after T\+25min, or add your contribution now as your own statement\.$/,
  );
  assert.match(checkSummary({ ...late.check, outcome: { kind: "limited", resetAt: null } }), /Check again in a while, or add/);

  // The network, a GitHub that never answers, and a GitHub that answers nonsense.
  const offline = await line("offline", "offline");
  assert.deepEqual(offline.check.outcome, { kind: "unreachable" });
  assert.match(checkSummary(offline.check), /^GitHub could not be reached from this network\./);
  const silent = github("silent", "silent");
  const slow = await checkEvidence(typed, "asha-v", options(silent, { timeout: 20 }));
  assert.deepEqual(slow.outcome, { kind: "unreachable" });
  const broken = await line(() => respond(500, { message: "Server Error" }), () => assert.fail("not asked"));
  assert.deepEqual(broken.check.outcome, { kind: "failed" });
  for (const unsure of [offline.line, evidenceLine(slow, "UTC"), broken.line])
    assert.equal(unsure, "Own statement, not confirmed by Tayo: GitHub could not be asked about kirana/ledger (30 Nov 2026)");

  // Nothing is saved as a finding unless GitHub gave a count: every other line starts with the mark and holds no number of commits.
  for (const check of [none, anonymous, missing, empty, early, late, offline, broken]) {
    assert.ok(check.line.startsWith(ownStatement), check.line);
    assert.doesNotMatch(check.line, /\d+ commits? by/);
    assert.match(evidenceBlock("My part.", check.check, "UTC"), /^My part\.\nProject source: https:\/\/github\.com\/kirana(-labs)?\/ledger\nOwn statement, not confirmed by Tayo: /);
    assert.match(checkSummary(check.check), /own statement/);
  }
});

test("a check the person has moved on from says nothing, and the day is the day it was made", async () => {
  const leaving = new AbortController();
  const hub = github("silent", "silent");
  const pending = checkEvidence(typed, "asha-v", options(hub, { signal: leaving.signal }));
  leaving.abort();
  await assert.rejects(pending, (error) => error.name === "AbortError");
  const gone = new AbortController();
  gone.abort();
  await assert.rejects(checkEvidence(typed, "asha-v", options(github(ledger, ledger), { signal: gone.signal })));

  assert.equal(checkedDay(noon, "UTC"), "30 Nov 2026");
  assert.equal(checkedDay(Date.UTC(2026, 10, 30, 20), "Asia/Kolkata"), "1 Dec 2026");
  assert.equal(checkedDay(Date.UTC(2027, 0, 5), "UTC"), "5 Jan 2027");
});
