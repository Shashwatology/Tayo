"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUpRight, Star } from "lucide-react";
import home from "@/components/editorial/home.module.css";
import {
  agents,
  leadAgent,
  statusLabel,
  type SheetProfile,
} from "./data";
import { setSheetProfile, useSheetProfile } from "./profile";
import s from "./agents.module.css";

type Pulse = {
  fetchedAt: string;
  total: number;
  boards: { id: string; name: string; source: string; count: number | null }[];
  roles: { role: string; company: string; location: string; url: string }[];
};

/** Live numbers from the employer boards the Research agent already reads. */
function RolesPulse() {
  const host = useRef<HTMLDivElement>(null);
  const [pulse, setPulse] = useState<Pulse | "loading" | "error" | null>(null);

  useEffect(() => {
    const node = host.current;
    if (!node) return;
    const controller = new AbortController();
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        setPulse("loading");
        fetch("/api/landing/pulse", { signal: controller.signal })
          .then((res) =>
            res.ok ? (res.json() as Promise<Pulse>) : Promise.reject(res),
          )
          .then(setPulse)
          .catch(() => {
            if (!controller.signal.aborted) setPulse("error");
          });
      },
      { rootMargin: "240px" },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      controller.abort();
    };
  }, []);

  const ready = pulse && typeof pulse === "object" ? pulse : null;
  return (
    <div className={s.panel} ref={host}>
      <p className={s.panelKicker}>
        <i className={s.pulse} data-on={ready ? "true" : undefined} /> Live ·
        Research agent
      </p>
      <h3>Open roles on the boards it reads</h3>
      <div aria-live="polite">
        {!ready && pulse !== "error" && (
          <p className={s.muted}>Reading the employer boards…</p>
        )}
        {pulse === "error" && (
          <p className={s.muted}>
            The employer boards did not answer just now. Studio lists their
            roles as soon as they do.
          </p>
        )}
        {ready && (
          <>
            <p className={s.total}>
              <strong>{ready.total.toLocaleString("en-IN")}</strong> open roles
              across {ready.boards.filter((b) => b.count !== null).length}{" "}
              employer boards
            </p>
            <ul className={s.boards}>
              {ready.boards.map((board) => (
                <li key={board.id}>
                  <span>{board.name}</span>
                  <small>{board.source}</small>
                  <b>{board.count === null ? "No answer" : board.count}</b>
                </li>
              ))}
            </ul>
            {ready.roles.length > 0 && (
              <ul className={s.roles}>
                {ready.roles.map((role) => (
                  <li key={role.url}>
                    <a href={role.url} target="_blank" rel="noreferrer">
                      {role.role} <ArrowUpRight size={12} />
                    </a>
                    <small>
                      {role.company}
                      {role.location ? " · " + role.location : ""}
                    </small>
                  </li>
                ))}
              </ul>
            )}
            <p className={s.stampLine}>
              Read at{" "}
              {new Date(ready.fetchedAt).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}{" "}
              from Greenhouse and Lever. Each title opens the employer’s own
              posting.
            </p>
          </>
        )}
      </div>
    </div>
  );
}

type GitHubUser = {
  login: string;
  name: string | null;
  bio: string | null;
  public_repos: number;
  html_url: string;
};
type GitHubRepo = {
  name: string;
  html_url: string;
  description: string | null;
  language: string | null;
  stargazers_count: number;
  pushed_at: string;
  fork: boolean;
  archived: boolean;
};
type Lookup =
  | { status: "idle" | "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; user: GitHubUser; repos: GitHubRepo[] };

const usernamePattern = /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/;
const clip = (text: string, max: number) =>
  text.length > max ? text.slice(0, max - 1).trimEnd() + "…" : text;

/** Only what GitHub says about the account goes on the sheet. */
function toSheet(user: GitHubUser, repos: GitHubRepo[]): SheetProfile {
  const languages = [
    ...new Set(repos.map((repo) => repo.language).filter(Boolean)),
  ].slice(0, 3) as string[];
  const [top, second] = repos;
  return {
    source: "github",
    name: clip(user.name || user.login, 22),
    headline: user.bio ? clip(user.bio, 44) : "@" + user.login + " on GitHub",
    before: [
      [
        "GitHub",
        "@" + user.login + " · " + user.public_repos + " public repositories",
      ],
      ["Projects", clip(repos.map((repo) => repo.name).join(", "), 60)],
      ["Languages", languages.join(" · ") || "Not listed"],
    ],
    role: "your next role",
    evidenceLabel: "Strongest public project",
    evidence: top.description
      ? clip(top.description, 108)
      : "Add one line here: what you built and how you checked it.",
    repoLabel: "From GitHub",
    repo: { name: clip(top.name, 22), meta: top.language ?? "Code" },
    proofLabel: second ? "Also on GitHub" : "Next",
    proof: second
      ? clip(second.name + (second.description ? ". " + second.description : ""), 84)
      : "Add a second project when you have one.",
    subject: clip("your next role · " + top.name, 52),
    questions: [
      clip("What does " + top.name + " do?", 46),
      "What would you change in it now?",
    ],
  };
}

/** The Résumé agent's first step, run for real against GitHub's public API. */
function GitHubLookup() {
  const sheet = useSheetProfile();
  const [login, setLogin] = useState("");
  const [lookup, setLookup] = useState<Lookup>({ status: "idle" });

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const name = login.trim().replace(/^@/, "");
    if (!usernamePattern.test(name)) {
      setLookup({
        status: "error",
        message: "Enter a GitHub username, for example octocat.",
      });
      return;
    }
    setLookup({ status: "loading" });
    try {
      const headers = { Accept: "application/vnd.github+json" };
      const base = "https://api.github.com/users/" + name;
      const [userRes, repoRes] = await Promise.all([
        fetch(base, { headers }),
        fetch(base + "/repos?per_page=100&sort=pushed&type=owner", { headers }),
      ]);
      if (userRes.status === 404)
        throw new Error("There is no GitHub account with that username.");
      if ([userRes.status, repoRes.status].some((c) => c === 403 || c === 429))
        throw new Error(
          "GitHub’s public limit for this network is used up. Try again in a while.",
        );
      if (!userRes.ok || !repoRes.ok)
        throw new Error("GitHub did not answer. Try again.");
      const user = (await userRes.json()) as GitHubUser;
      const repos = ((await repoRes.json()) as GitHubRepo[])
        .filter((repo) => !repo.fork && !repo.archived)
        .sort(
          (a, b) =>
            b.stargazers_count - a.stargazers_count ||
            b.pushed_at.localeCompare(a.pushed_at),
        )
        .slice(0, 3);
      if (!repos.length)
        throw new Error(
          "This account has no public repositories of its own yet.",
        );
      setLookup({ status: "ready", user, repos });
      setSheetProfile(toSheet(user, repos));
    } catch (error) {
      setLookup({
        status: "error",
        message:
          error instanceof TypeError || !(error instanceof Error)
            ? "GitHub could not be reached from this network."
            : error.message,
      });
    }
  }

  function clear() {
    setSheetProfile(null);
    setLookup({ status: "idle" });
    setLogin("");
  }

  return (
    <div className={s.panel}>
      <p className={s.panelKicker}>
        <i
          className={s.pulse}
          data-on={lookup.status === "ready" ? "true" : undefined}
        />{" "}
        Live · Résumé agent
      </p>
      <h3>Try it with your GitHub</h3>
      <p className={s.muted}>
        The agent starts from work you can show. Enter a username to pull its
        strongest public projects.
      </p>
      <form className={s.form} onSubmit={submit}>
        <label htmlFor="github-login">GitHub username</label>
        <div>
          <input
            id="github-login"
            name="github"
            value={login}
            onChange={(event) => setLogin(event.target.value)}
            placeholder="octocat"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={40}
            aria-describedby="github-note"
          />
          <button type="submit" disabled={lookup.status === "loading"}>
            {lookup.status === "loading" ? "Fetching…" : "Fetch projects"}
          </button>
        </div>
      </form>
      <div aria-live="polite">
        {lookup.status === "error" && (
          <p className={s.error}>{lookup.message}</p>
        )}
        {lookup.status === "ready" && (
          <>
            <p className={s.total}>
              <strong>{lookup.user.name || lookup.user.login}</strong>{" "}
              {lookup.user.public_repos} public repositories
            </p>
            <ul className={s.repos}>
              {lookup.repos.map((repo) => (
                <li key={repo.name}>
                  <a href={repo.html_url} target="_blank" rel="noreferrer">
                    {repo.name} <ArrowUpRight size={12} />
                  </a>
                  <p>{repo.description || "No description yet."}</p>
                  <small>
                    {repo.language ?? "Code"}
                    <span>
                      <Star size={11} /> {repo.stargazers_count}
                    </span>
                    <span>
                      Updated{" "}
                      {new Date(repo.pushed_at).toLocaleDateString("en-GB", {
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                  </small>
                </li>
              ))}
            </ul>
            <p className={s.done}>
              The sheet in the story above now carries this name and these
              projects. <a href="#top">Scroll up to watch it travel.</a>
            </p>
          </>
        )}
      </div>
      {sheet.source === "github" && (
        <button className={s.clear} type="button" onClick={clear}>
          Put the original back
        </button>
      )}
      <p className={s.stampLine} id="github-note">
        Your browser asks GitHub’s public API directly. Tayo’s servers never
        see the username and nothing is stored.
      </p>
    </div>
  );
}

const promises = [
  {
    title: "You approve every send.",
    body: "Outreach leaves from your own Gmail, one email at a time, after you press Approve and send.",
  },
  {
    title: "Sources stay attached.",
    body: "Every role links to the employer’s original posting, and every skill points at the résumé line it came from.",
  },
  {
    title: "Your résumé is read on your device.",
    body: "A text PDF is parsed in your browser. Saving a cloud copy is a separate choice.",
  },
  {
    title: "The story above is an illustration.",
    body: "The stamp shows where the page is headed. People make hiring decisions, and Tayo does not promise one.",
  },
];

export function AgentsDetail() {
  return (
    <section className={s.section} id="agents" aria-labelledby="agents-title">
      <div className={home.sectionTop}>
        <span className={home.kicker}>
          <span className={home.tick} /> The agents, in detail
        </span>
        <a className={home.sectionLink} href="#for-teams">
          For hiring teams <ArrowDown size={14} />
        </a>
      </div>
      <div className={home.sectionHeading}>
        <h2 id="agents-title">What each agent does today.</h2>
        <p>Five jobs. Each names its sources and stops for your approval.</p>
      </div>

      <ol className={s.list}>
        {agents.map((agent, index) => (
          <li className={s.row} key={agent.id} data-reveal="">
            <div className={s.who}>
              <span className={s.index} aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
              </span>
              <div>
                <h3>
                  <agent.icon size={17} strokeWidth={1.5} aria-hidden="true" />
                  {agent.name}
                </h3>
                <span className={s.badge} data-status={agent.status}>
                  {statusLabel[agent.status]}
                </span>
              </div>
            </div>
            <p className={s.does}>{agent.does}</p>
            <dl className={s.facts}>
              <div>
                <dt>Reads</dt>
                <dd>{agent.reads}</dd>
              </div>
              <div>
                <dt>Works today</dt>
                <dd>{agent.today}</dd>
              </div>
              <div>
                <dt>In build</dt>
                <dd>{agent.next}</dd>
              </div>
              <div>
                <dt>Your call</dt>
                <dd>{agent.approval}</dd>
              </div>
            </dl>
          </li>
        ))}
      </ol>
      <p className={s.lead}>
        <span className={s.badge} data-status={leadAgent.status}>
          {statusLabel[leadAgent.status]}
        </span>
        <strong>{leadAgent.name}.</strong> {leadAgent.today} {leadAgent.next}{" "}
        <Link href="/studio">
          Open Career Studio <ArrowUpRight size={13} />
        </Link>
      </p>

      <div className={s.live} data-reveal="">
        <RolesPulse />
        <GitHubLookup />
      </div>

      <ul className={s.promises}>
        {promises.map((item) => (
          <li key={item.title} data-reveal="">
            <strong>{item.title}</strong>
            <span>{item.body}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
