/**
 * The Evidence Check: when a person attaches a GitHub repository to their résumé, ask GitHub's public
 * API whether the GitHub account they name has commits in it, and write down exactly what came back.
 *
 * What this can show: that an account has commits on the repository's default branch. What it cannot
 * show: that the account belongs to the person, or work that sits in an open pull request, a fork, or
 * under another account. So a count is written as a count, and everything else is written as the
 * person's own statement that Tayo could not confirm. Saving is never refused.
 *
 * The browser asks GitHub directly, without signing in. GitHub allows sixty such requests an hour from
 * one network address; a check uses two.
 */

/** GitHub's own rule for an account name, as the landing page's lookup reads one. */
const loginPattern = /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/;
const shortPattern = /^([a-z\d][a-z\d-]{0,38})\/([a-z\d_.-]{1,100})\/?$/i;
// A pasted address may go on past the repository, to a branch or a file.
const addressPattern =
  /^https:\/\/(?:www\.)?github\.com\/([a-z\d][a-z\d-]{0,38})\/([a-z\d_.-]{1,100})(?:[/?#].*)?$/i;

/** `owner/repository`, or the address of one on github.com. null when it is neither. */
export function readRepository(text: string): { owner: string; repo: string } | null {
  const typed = text.trim();
  const match = typed.match(shortPattern) ?? typed.match(addressPattern);
  if (!match) return null;
  const repo = match[2].replace(/\.git$/i, "");
  if (!repo || [".", ".."].includes(repo)) return null;
  return { owner: match[1], repo };
}

/** A GitHub account name, with or without a leading @. "" when none was typed, null when it cannot be one. */
export function readLogin(text: string): string | null {
  const name = text.trim().replace(/^@/, "");
  if (!name) return "";
  return loginPattern.test(name) ? name : null;
}

/**
 * The GitHub account a résumé names by a link to its profile, to offer in the username box.
 * A link to a repository (github.com/owner/repository) names its owner, who may be someone else, so it
 * is not taken. "" when the text has no profile link.
 */
export function loginIn(text: string): string {
  const links = text.matchAll(
    /(?<![a-z0-9-])((?:[a-z0-9-]+\.)*)github\.com\/([a-z0-9](?:[a-z0-9]|-(?=[a-z0-9])){0,38})(?![a-z0-9-])(\/[a-z0-9_.-]*[a-z0-9_-])?/gi,
  );
  for (const [, host, login, more] of links)
    if (!more && ["", "www."].includes(host.toLowerCase())) return login;
  return "";
}

type Headers = { get(name: string): string | null };
const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
const text = (value: unknown) => (typeof value === "string" ? value : "");

/** Why GitHub could not be read. `limited` carries when the hourly limit starts again, where GitHub said. */
export type Unread =
  | { state: "missing" }
  | { state: "limited"; resetAt: number | null }
  | { state: "failed" };

/**
 * A refusal, read from the status and the headers. A 403 is the hourly limit only when GitHub says so:
 * by a remaining count of zero, a Retry-After, or its message.
 */
function unread(
  status: number,
  body: unknown,
  headers: Headers,
  now: number,
): Unread {
  const message = text(record(body).message);
  const limited =
    status === 429 ||
    (status === 403 &&
      (headers.get("x-ratelimit-remaining") === "0" ||
        headers.get("retry-after") !== null ||
        /rate limit/i.test(message)));
  if (limited) {
    const reset = Number(headers.get("x-ratelimit-reset"));
    const wait = Number(headers.get("retry-after"));
    return {
      state: "limited",
      resetAt:
        Number.isFinite(reset) && reset > 0
          ? reset * 1000
          : Number.isFinite(wait) && wait > 0
            ? now + wait * 1000
            : null,
    };
  }
  // A private repository and one that does not exist look the same from outside: 404.
  if (status === 404 || status === 403 || status === 451) return { state: "missing" };
  return { state: "failed" };
}

export type Repository = {
  /** As GitHub names it now, which can differ from what was typed after a rename. */
  name: string;
  url: string;
  description: string;
  language: string;
};
export type RepositoryAnswer = ({ state: "found" } & Repository) | Unread;

/** GitHub's answer to "what is this repository?". */
export function repositoryAnswer(
  status: number,
  body: unknown,
  headers: Headers,
  now = Date.now(),
): RepositoryAnswer {
  if (status !== 200) return unread(status, body, headers, now);
  const item = record(body);
  const name = text(item.full_name);
  if (!readRepository(name)) return { state: "failed" };
  if (item.private === true) return { state: "missing" };
  return {
    state: "found",
    name,
    url: "https://github.com/" + name,
    description: text(item.description).replace(/\s+/g, " ").trim().slice(0, 300),
    language: text(item.language).slice(0, 40),
  };
}

export type CommitAnswer =
  /** How many commits on the default branch the account authored, and the day of the newest. 0 is an answer too. */
  | { state: "counted"; count: number; latest: string }
  /** The repository has no commits at all. */
  | { state: "empty" }
  | Unread;

/**
 * GitHub's answer to "the commits by this account, one to a page". The count is the number of the last
 * page, which GitHub gives in the Link header; with no such header the page itself is all there is.
 */
export function commitAnswer(
  status: number,
  body: unknown,
  headers: Headers,
  now = Date.now(),
): CommitAnswer {
  if (status === 409) return { state: "empty" };
  if (status !== 200) return unread(status, body, headers, now);
  if (!Array.isArray(body)) return { state: "failed" };
  const last = /[?&]page=(\d+)[^>]*>;\s*rel="last"/.exec(headers.get("link") ?? "");
  const count = last ? Number(last[1]) : body.length;
  if (!Number.isSafeInteger(count) || count < body.length) return { state: "failed" };
  const date = text(record(record(record(body[0]).commit).author).date);
  return {
    state: "counted",
    count,
    latest: Number.isNaN(Date.parse(date)) ? "" : date,
  };
}

/** One check, as it is shown and as it is saved. */
export type Check = {
  /** The repository as GitHub names it, or as it was typed when GitHub did not show it. */
  repository: string;
  url: string;
  /** The account that was asked about. "" when none was given. */
  login: string;
  /** What GitHub says the repository is, when it could be read. */
  about: Repository | null;
  outcome:
    | { kind: "commits"; count: number; latest: string }
    | { kind: "none" }
    | { kind: "no-account" }
    | { kind: "empty" }
    | { kind: "missing" }
    | { kind: "limited"; resetAt: number | null }
    | { kind: "unreachable" }
    | { kind: "failed" };
  checkedAt: number;
};

type CheckOptions = {
  fetcher?: typeof fetch;
  now?: () => number;
  /** Aborted when the caller has moved on. */
  signal?: AbortSignal;
  /** Longest wait for both of GitHub's answers together, in milliseconds. */
  timeout?: number;
};
const api = "https://api.github.com/repos/";
const accept = { Accept: "application/vnd.github+json" };

/**
 * Asks GitHub about one repository and, when an account is named, about that account's commits in it.
 * Never throws for something GitHub or the network did: every case comes back as an outcome, and
 * so does a GitHub that takes too long. It does throw when the caller's own signal is aborted, so a
 * caller that has moved on hears nothing else.
 */
export async function checkEvidence(
  repository: { owner: string; repo: string },
  login: string,
  { fetcher = fetch, now = Date.now, signal, timeout = 15_000 }: CheckOptions = {},
): Promise<Check> {
  const typed = repository.owner + "/" + repository.repo;
  const base = {
    repository: typed,
    url: "https://github.com/" + typed,
    login,
    about: null,
  };
  const waiting = new AbortController();
  const stop = () => waiting.abort();
  if (signal?.aborted) stop();
  signal?.addEventListener("abort", stop, { once: true });
  const timer = setTimeout(stop, timeout);
  const ask = async (path: string) => {
    const response = await fetcher(api + path, {
      headers: accept,
      cache: "no-store",
      signal: waiting.signal,
    });
    const body: unknown = await response.json().catch(() => null);
    return { status: response.status, body, headers: response.headers };
  };
  const done = (outcome: Check["outcome"], about: Repository | null = null): Check => ({
    ...base,
    ...(about ? { repository: about.name, url: about.url, about } : {}),
    outcome,
    checkedAt: now(),
  });
  try {
    const first = await ask(typed);
    const found = repositoryAnswer(first.status, first.body, first.headers, now());
    if (found.state === "limited") return done({ kind: "limited", resetAt: found.resetAt });
    if (found.state !== "found") return done({ kind: found.state });
    const about: Repository = {
      name: found.name,
      url: found.url,
      description: found.description,
      language: found.language,
    };
    if (!login) return done({ kind: "no-account" }, about);
    const second = await ask(
      found.name + "/commits?" + new URLSearchParams({ author: login, per_page: "1" }),
    );
    const counted = commitAnswer(second.status, second.body, second.headers, now());
    if (counted.state === "counted")
      return done(
        counted.count > 0
          ? { kind: "commits", count: counted.count, latest: counted.latest }
          : { kind: "none" },
        about,
      );
    if (counted.state === "limited")
      return done({ kind: "limited", resetAt: counted.resetAt }, about);
    return done({ kind: counted.state }, about);
  } catch (error) {
    if (signal?.aborted) throw error;
    return done({ kind: "unreachable" });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", stop);
  }
}

/** The day a check was made, as "30 Nov 2026". The person's own day unless a time zone is given. */
export function checkedDay(at: number, timeZone?: string) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone,
  }).format(at);
}

const commits = (count: number) =>
  count.toLocaleString("en-IN") + (count === 1 ? " commit" : " commits");
/** Starts every line that Tayo could not confirm, so it is never read as a finding. */
export const ownStatement = "Own statement, not confirmed by Tayo: ";

/**
 * The line saved with the person's own words. It says what was checked and what was found, and no more:
 * a count when GitHub gave one, otherwise that this is the person's own statement and why it stayed one.
 */
export function evidenceLine(check: Check, timeZone?: string): string {
  const { outcome, repository, login } = check;
  const day = checkedDay(check.checkedAt, timeZone);
  if (outcome.kind === "commits")
    return (
      commits(outcome.count) +
      " by @" +
      login +
      " in " +
      repository +
      " (checked on GitHub, " +
      day +
      ")"
    );
  const why =
    outcome.kind === "none"
      ? "GitHub shows no commits by @" + login + " on the default branch of " + repository
      : outcome.kind === "no-account"
        ? "no GitHub account was given to check against " + repository
        : outcome.kind === "empty"
          ? "GitHub shows no commits in " + repository
          : outcome.kind === "missing"
            ? "GitHub shows no public repository at " + repository
            : "GitHub could not be asked about " + repository;
  const checked = ["none", "empty", "missing"].includes(outcome.kind)
    ? " (checked on GitHub, " + day + ")"
    : " (" + day + ")";
  return ownStatement + why + checked;
}

/** Everything added to the résumé for one piece of evidence: the person's words, the source, and what the check found. */
export function evidenceBlock(contribution: string, check: Check, timeZone?: string) {
  return [
    contribution.trim(),
    "Project source: " + check.url,
    evidenceLine(check, timeZone),
  ].join("\n");
}

/** What the check found, said to the person. `clock` writes the time a limit ends. */
export function checkSummary(
  check: Check,
  clock: (at: number) => string = (at) =>
    new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }),
): string {
  const { outcome, repository, login } = check;
  switch (outcome.kind) {
    case "commits":
      return (
        "GitHub shows " +
        commits(outcome.count) +
        " by @" +
        login +
        " in " +
        repository +
        (outcome.latest
          ? ", the latest on " + checkedDay(Date.parse(outcome.latest), "UTC")
          : "") +
        ". This shows that the account has commits there. Tayo cannot check that the account is yours."
      );
    case "none":
      return (
        "GitHub shows no commits by @" +
        login +
        " on the default branch of " +
        repository +
        ". Work in an open pull request, in a fork or under another account is not counted. You can still add your contribution: it is saved as your own statement, not as something Tayo confirmed."
      );
    case "no-account":
      return (
        "No GitHub username was given, so nothing about your part in " +
        repository +
        " was checked. Your contribution is saved as your own statement. Add your username and check again to have your commits counted."
      );
    case "empty":
      return (
        "GitHub shows no commits in " +
        repository +
        " yet. Your contribution is saved as your own statement."
      );
    case "missing":
      return (
        "GitHub shows no public repository at " +
        repository +
        ". It may be private, or the name may be different. You can still add it: it is saved as your own statement, not as something Tayo confirmed."
      );
    case "limited":
      return (
        "GitHub’s public limit for this network is used up: it allows sixty requests an hour without signing in. " +
        (outcome.resetAt
          ? "Check again after " + clock(outcome.resetAt) + ", "
          : "Check again in a while, ") +
        "or add your contribution now as your own statement."
      );
    case "unreachable":
      return "GitHub could not be reached from this network. Check again, or add your contribution now as your own statement.";
    default:
      return "GitHub did not answer as expected. Check again, or add your contribution now as your own statement.";
  }
}
