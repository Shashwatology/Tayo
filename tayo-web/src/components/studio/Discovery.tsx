"use client";
import { useEffect, useState } from "react";
import { PostingFacts } from "./PostingFacts";
import { ArrowUpRight, Bookmark, Search } from "lucide-react";
import {
  boards,
  safeUrl,
  type Job,
  type Workspace,
  type Board,
} from "@/lib/studio/model";
const blankJob = {
  company: "",
  role: "",
  description: "",
  url: "",
  location: "",
};
export function Discovery({
  work,
  save,
  notify,
}: {
  work: Workspace;
  save: (j: Job) => void;
  notify: (s: string) => void;
}) {
  const [board, setBoard] = useState<Board>("groww");
  const [retry, setRetry] = useState(0);
  const [query, setQuery] = useState("");
  const [location, setLocation] = useState("");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [manual, setManual] = useState<Omit<Job, "id">>(blankJob);
  const [pending, setPending] = useState("");
  const [limit, setLimit] = useState(12);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    (async () => {
      setLoading(true);
      setError("");
      setJobs([]);
      try {
        const response = await fetch("/api/studio/jobs?board=" + board, {
          signal: controller.signal,
        });
        const data = await response.json();
        if (!response.ok)
          throw new Error(data.error || "Could not reach this board.");
        if (active) setJobs(data.jobs);
      } catch (e) {
        if (active)
          setError(e instanceof Error ? e.message : "Board unavailable.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
      controller.abort();
    };
  }, [board, retry]);
  const results = jobs.filter(
    (j) =>
      j.role.toLowerCase().includes(query.trim().toLowerCase()) &&
      j.location.toLowerCase().includes(location.trim().toLowerCase()),
  );
  async function getPosting(job: Job) {
    setPending(job.id);
    try {
      const [source, id] = job.id.split("/");
      const r = await fetch(
        "/api/studio/jobs?" + new URLSearchParams({ board: source, id }),
      );
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      save({ ...d.job, channel: "Employer careers page" });
    } catch (e) {
      notify(
        e instanceof Error
          ? e.message
          : "Could not save the full posting. Add it manually below.",
      );
    } finally {
      setPending("");
    }
  }
  return (
    <>
      <section className="stu-panel">
        <div className="stu-panel-title">
          <h2>Employer boards</h2>
          <span className="stu-meta">Greenhouse · Lever · Ashby · Freelancer</span>
        </div>
        <div className="stu-filters">
          <label>
            Employer or marketplace
            <select
              value={board}
              onChange={(e) => {
                setBoard(e.target.value as Board);
                setLimit(12);
              }}
            >
              {Object.entries(boards).map(([id, b]) => (
                <option key={id} value={id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Role title
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setLimit(12);
              }}
              placeholder="Search titles"
            />
          </label>
          <label>
            Location
            <input
              type="search"
              value={location}
              onChange={(e) => {
                setLocation(e.target.value);
                setLimit(12);
              }}
              placeholder="City, country or remote"
            />
          </label>
        </div>
        {work.target && (
          <button
            className="stu-text"
            onClick={() => {
              setQuery(work.target);
              setLimit(12);
            }}
          >
            <Search size={14} /> Use my target · {work.target}
          </button>
        )}
        {loading ? (
          <p role="status">Reading published openings…</p>
        ) : error ? (
          <p role="alert">
            {error}{" "}
            <button className="stu-text" onClick={() => setRetry((v) => v + 1)}>
              Retry
            </button>
          </p>
        ) : (
          <>
            <p className="stu-meta" aria-live="polite">
              {results.length} matching openings
            </p>
            {results.slice(0, limit).map((j) => (
              <article className="stu-job" key={j.id}>
                <div>
                  <h3>{j.role}</h3>
                  <p>
                    {j.company} · {j.location || "Location on posting"}
                  </p>
                </div>
                <div className="stu-actions">
                  <a
                    className="stu-icon"
                    aria-label={"Open " + j.role + " employer posting"}
                    href={j.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <ArrowUpRight size={17} />
                  </a>
                  <button
                    className="stu-outline"
                    disabled={
                      !!pending || work.applications.some((a) => a.id === j.id)
                    }
                    onClick={() => void getPosting(j)}
                  >
                    <Bookmark size={14} />
                    {pending === j.id
                      ? "Saving…"
                      : work.applications.some((a) => a.id === j.id)
                        ? "Saved"
                        : "Save role"}
                  </button>
                </div>
              </article>
            ))}
            {results.length === 0 && (
              <p>
                Try a broader title or another employer. You can also add a role
                below.
              </p>
            )}
            {results.length > limit && (
              <button
                className="stu-outline"
                onClick={() => setLimit((l) => l + 12)}
              >
                Show more roles
              </button>
            )}
          </>
        )}
      </section>
      <section className="stu-panel">
        <h2>Add a posting</h2>
        <p>Paste a role from a company careers page or job portal. You can bring your own links from <a href="https://www.linkedin.com/jobs/" target="_blank" rel="noreferrer">LinkedIn</a>, <a href="https://www.fiverr.com/" target="_blank" rel="noreferrer">Fiverr</a> or <a href="https://www.wework.com/careers/" target="_blank" rel="noreferrer">WeWork careers</a>. Remote feed listings link back to <a href="https://weworkremotely.com/" target="_blank" rel="noreferrer">We Work Remotely</a>.</p>
        <form
          className="stu-form"
          onSubmit={(e) => {
            e.preventDefault();
            const url = manual.url.trim();
            if (url && !safeUrl(url)) {
              notify("Enter a secure https posting URL.");
              return;
            }
            if (!manual.role.trim() || !manual.company.trim()) {
              notify("Enter a role and company.");
              return;
            }
            save({
              ...manual,
              company: manual.company.trim(),
              role: manual.role.trim(),
              url: safeUrl(url),
              id: crypto.randomUUID(),
            });
            setManual(blankJob);
          }}
        >
          <div className="stu-pair">
            <label>
              Role title
              <input
                required
                maxLength={200}
                value={manual.role}
                onChange={(e) => setManual({ ...manual, role: e.target.value })}
              />
            </label>
            <label>
              Company
              <input
                required
                maxLength={200}
                value={manual.company}
                onChange={(e) =>
                  setManual({ ...manual, company: e.target.value })
                }
              />
            </label>
          </div>
          <label>
            Posting URL (optional)
            <input
              type="url"
              maxLength={1800}
              value={manual.url}
              onChange={(e) => setManual({ ...manual, url: e.target.value })}
            />
          </label>
          <label>
            Job description
            <textarea
              required
              rows={4}
              maxLength={10000}
              value={manual.description}
              onChange={(e) =>
                setManual({ ...manual, description: e.target.value })
              }
            />
          </label>
          <PostingFacts
            facts={manual}
            update={(part) => setManual((prev) => ({ ...prev, ...part }))}
          />
          <button className="stu-btn">
            Save to tracker <Bookmark size={15} />
          </button>
        </form>
      </section>
    </>
  );
}
