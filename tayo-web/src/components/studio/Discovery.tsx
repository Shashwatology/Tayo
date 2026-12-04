"use client";
import { useEffect, useMemo, useState } from "react";
import { PostingFacts } from "./PostingFacts";
import { ArrowUpRight, Bookmark, Search } from "lucide-react";
import {
  boards,
  safeUrl,
  skillNames,
  type Job,
  type Workspace,
  type Board,
} from "@/lib/studio/model";
import { employerBoards, otherSources } from "@/lib/studio/boards";
import {
  accountHeaders,
  friendlyAccountError,
  useTayoAccount,
} from "@/lib/account/client";
import {
  hasAsk,
  isBoardAnswer,
  isSearchAnswer,
  loadJson,
  placeFilter,
  researchAsk,
  titleFilter,
  titleWords,
  type RankedJob,
  type SearchAnswer,
} from "@/lib/studio/research";
const blankJob = {
  company: "",
  role: "",
  description: "",
  url: "",
  location: "",
};
const pageSize = 12;
const json = { "Content-Type": "application/json" };
/** Look at one employer's board, or across every employer's. */
type Scope = "one" | "all";
/** What a request for openings came to. A request still under way has none. */
type Outcome =
  | { kind: "failed"; message: string }
  | { kind: "board"; jobs: RankedJob[]; titlesOnly: boolean }
  | { kind: "search"; answer: SearchAnswer };

const count = (value: number) => value.toLocaleString("en-IN");
/** “backend” and “engineer”, as a sentence lists them. */
function quoted(words: string[]) {
  const marked = words.map((word) => "“" + word + "”");
  return marked.length > 1
    ? marked.slice(0, -1).join(", ") + " and " + marked[marked.length - 1]
    : (marked[0] ?? "");
}
function isPosting(value: unknown): value is { job: Job } {
  const job = (value as { job?: unknown } | null)?.job;
  return (
    !!job &&
    typeof job === "object" &&
    ["id", "role", "company", "location", "url", "description"].every(
      (key) => typeof (job as Record<string, unknown>)[key] === "string",
    )
  );
}

/** What one employer's board holds for the two boxes, in one sentence. */
function boardSummary(
  at: string,
  total: number,
  placed: number,
  matches: number,
  words: string[],
  place: string,
) {
  const inPlace = "in a place matching “" + place + "”";
  if (!total) return "No openings are listed " + at + " right now.";
  if (!placed) return "No opening " + at + " is " + inPlace + ".";
  if (words.length)
    return (
      (matches
        ? count(matches) +
          " of " +
          count(total) +
          " openings " +
          at +
          (matches === 1 ? " has " : " have ")
        : "No opening " + at + " has ") +
      quoted(words) +
      " in the title" +
      (place ? ", " + inPlace : "") +
      "."
    );
  if (place)
    return (
      count(placed) +
      " of " +
      count(total) +
      " openings " +
      at +
      (placed === 1 ? " is " : " are ") +
      inPlace +
      "."
    );
  return count(total) + (total === 1 ? " opening " : " openings ") + at + ".";
}

/** What a search across every employer found for the two boxes, in one sentence. */
function searchSummary(
  answer: SearchAnswer,
  words: string[],
  place: string,
  order: string,
) {
  const across =
    "across " +
    count(answer.boardsRead) +
    (answer.boardsRead === 1 ? " employer board" : " employer boards");
  const where = place ? ", in a place matching “" + place + "”" : "";
  const typed = quoted(words) + " in the title" + where + ".";
  if (answer.closest || (words.length && !answer.matching))
    return "No opening " + across + " has " + typed;
  if (!answer.matching)
    return (
      "No opening " + across + " fits " + order + " by its title" + where + "."
    );
  const some =
    count(answer.matching) +
    (answer.matching === 1 ? " opening " : " openings ") +
    across;
  return words.length
    ? some + (answer.matching === 1 ? " has " : " have ") + typed
    : some +
        (answer.matching === 1 ? " fits " : " fit ") +
        order +
        " by " +
        (answer.matching === 1 ? "its" : "their") +
        " title" +
        where +
        ".";
}

function Openings({
  jobs,
  limit,
  more,
  work,
  pending,
  onSave,
}: {
  jobs: RankedJob[];
  limit: number;
  more: () => void;
  work: Workspace;
  pending: string;
  onSave: (job: RankedJob) => void;
}) {
  return (
    <>
      {jobs.slice(0, limit).map((j) => {
        const saved = work.applications.some(
          (a) => a.id === j.id || (!!j.url && a.url === j.url),
        );
        const href = safeUrl(j.url);
        return (
          <article className="stu-job" key={j.id}>
            <div>
              <h3>{j.role}</h3>
              <p>
                {j.company} · {j.location || "Location on posting"}
              </p>
              {j.fit.why && <p className="stu-fit">{j.fit.why}</p>}
            </div>
            <div className="stu-actions">
              {href && (
                <a
                  className="stu-icon"
                  aria-label={"Open " + j.role + " employer posting"}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                >
                  <ArrowUpRight size={17} />
                </a>
              )}
              <button
                className="stu-outline"
                disabled={!!pending || saved}
                onClick={() => onSave(j)}
              >
                <Bookmark size={14} />
                {pending === j.id ? "Saving…" : saved ? "Saved" : "Save role"}
              </button>
            </div>
          </article>
        );
      })}
      {jobs.length > limit && (
        <button className="stu-outline" onClick={more}>
          Show more roles
        </button>
      )}
    </>
  );
}

export function Discovery({
  work,
  save,
  notify,
}: {
  work: Workspace;
  save: (j: Job) => void;
  notify: (s: string) => void;
}) {
  const { user, loading: signingIn } = useTayoAccount();
  const { source, target } = work;
  // What the server is told about the person: a target role and names of skills and fields. Never the résumé text.
  const ask = useMemo(() => researchAsk({ source, target }), [source, target]);
  const askKey = JSON.stringify(ask);
  const ranked = hasAsk(ask);
  const [scope, setScope] = useState<Scope>(ranked ? "all" : "one");
  const [board, setBoard] = useState<Board>("groww");
  const [retry, setRetry] = useState(0);
  // The résumé and target rank results. The title field is an explicit filter the candidate can add.
  const [query, setQuery] = useState("");
  const [location, setLocation] = useState("");
  // What the search across every employer was last sent: it follows the two boxes a moment after typing stops.
  const [sent, setSent] = useState({ title: "", where: "" });
  const [answer, setAnswer] = useState<{ key: string; outcome: Outcome } | null>(
    null,
  );
  const [manual, setManual] = useState<Omit<Job, "id">>(blankJob);
  const [pending, setPending] = useState("");
  const [limit, setLimit] = useState(pageSize);

  useEffect(() => {
    const timer = setTimeout(
      () =>
        setSent((now) =>
          now.title === query && now.where === location
            ? now
            : { title: query, where: location },
        ),
      450,
    );
    return () => clearTimeout(timer);
  }, [query, location]);

  const words = titleWords(query);
  const boardKey = ["one", board, askKey, retry].join("\n");
  // Across every employer there has to be something to search by: a typed title, or a target role or résumé.
  const searchKey =
    ranked || titleWords(sent.title).length
      ? ["all", askKey, sent.title.trim(), sent.where.trim(), retry].join("\n")
      : "";
  const key = scope === "one" ? boardKey : searchKey;
  const outcome = key && answer?.key === key ? answer.outcome : null;
  const typing = scope === "all" && (query !== sent.title || location !== sent.where);

  // One employer's board, ordered for this person. The two boxes then filter it here, as the person types.
  useEffect(() => {
    if (scope !== "one" || signingIn) return;
    const controller = new AbortController();
    // The request starts a moment later, so a screen that is closed at once, as React closes one in development, sends nothing.
    const timer = setTimeout(async () => {
      let headers: Record<string, string> = json;
      try {
        if (user) headers = { ...json, ...(await accountHeaders()) };
      } catch (error) {
        if (!controller.signal.aborted)
          setAnswer({ key: boardKey, outcome: { kind: "failed", message: friendlyAccountError(error) } });
        return;
      }
      const result = await loadJson(
        "/api/studio/jobs",
        {
          method: "POST",
          headers,
          body: JSON.stringify({ board, ...ask }),
          cache: "no-store",
        },
        { signal: controller.signal, valid: isBoardAnswer, timeout: 25_000 },
      );
      // A request the screen has moved on from is dropped without a word.
      if (controller.signal.aborted) return;
      if (result.ok)
        setAnswer({
          key: boardKey,
          outcome: {
            kind: "board",
            jobs: result.data.jobs,
            titlesOnly: result.data.titlesOnly === true,
          },
        });
      else if (!result.aborted)
        setAnswer({
          key: boardKey,
          outcome: { kind: "failed", message: result.message },
        });
    }, 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [scope, board, ask, boardKey, user, signingIn]);

  // Every employer's board at once. The server filters and cuts the list, so each change of the boxes asks again.
  useEffect(() => {
    // Where this site has sign-in, the search is for a signed-in person, so it waits until the account is known.
    if (scope !== "all" || !searchKey || signingIn) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      let headers: Record<string, string> = json;
      if (user) {
        try {
          headers = { ...json, ...(await accountHeaders()) };
        } catch (error) {
          if (!controller.signal.aborted)
            setAnswer({
              key: searchKey,
              outcome: { kind: "failed", message: friendlyAccountError(error) },
            });
          return;
        }
      }
      const result = await loadJson(
        "/api/studio/search",
        {
          method: "POST",
          headers,
          body: JSON.stringify({ ...ask, title: sent.title, where: sent.where }),
          cache: "no-store",
        },
        // The first reading of every board can take twenty seconds.
        { signal: controller.signal, valid: isSearchAnswer, timeout: 45_000 },
      );
      if (controller.signal.aborted) return;
      if (result.ok)
        setAnswer({
          key: searchKey,
          outcome: { kind: "search", answer: result.data },
        });
      else if (!result.aborted)
        setAnswer({
          key: searchKey,
          outcome: { kind: "failed", message: result.message },
        });
    }, 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [scope, ask, sent.title, sent.where, searchKey, user, signingIn]);

  const inPlace = placeFilter(location);
  const inTitle = titleFilter(query);
  const place = location.replace(/\s+/g, " ").trim();
  const boardJobs = outcome?.kind === "board" ? outcome.jobs : [];
  const placed = boardJobs.filter((j) => inPlace(j.location));
  const matches = placed.filter((j) => inTitle(j.role));
  // Nothing on this board has the typed words: the rest is shown instead, and the page says so.
  const others = words.length > 0 && matches.length === 0 ? placed : [];
  const found = outcome?.kind === "search" ? outcome.answer : null;
  const name = boards[board].name;
  const at = (employerBoards.includes(board) ? "at " : "on ") + name;
  const order = ask.target
    ? ask.skills.length || ask.tracks.length
      ? "your target role and résumé"
      : "your target role"
    : "the skills and fields in your résumé";
  const closestFirst = ranked
    ? "closest to " + order + " first"
    : "in the order the board lists them";
  function look(next: Scope) {
    setScope(next);
    setLimit(pageSize);
  }
  function clearTitle() {
    setQuery("");
    setLimit(pageSize);
  }

  async function getPosting(job: RankedJob) {
    const [from, id] = job.id.split("/");
    if (!Object.hasOwn(boards, from) || !id) {
      // The board gave this opening no id to read it again by, so it is saved as the list shows it.
      save({
        id: crypto.randomUUID(),
        role: job.role,
        company: job.company,
        location: job.location,
        url: job.url,
        description: "",
        channel: "Employer careers page",
      });
      notify(
        "Role saved without its posting text. Paste the job description into the tracker.",
      );
      return;
    }
    setPending(job.id);
    try {
      const headers = user ? await accountHeaders() : undefined;
      const result = await loadJson(
        "/api/studio/jobs?" + new URLSearchParams({ board: from, id }),
        { headers, cache: "no-store" },
        { valid: isPosting },
      );
      if (result.ok)
        save({
          ...result.data.job,
          channel: employerBoards.includes(from as Board)
            ? "Employer careers page"
            : "Other",
        });
      else if (!result.aborted)
        notify(result.message + " You can add the role by hand below.");
    } catch (error) {
      notify(friendlyAccountError(error));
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
        <div className="stu-scope" role="group" aria-label="Where to look">
          <button
            type="button"
            aria-pressed={scope === "one"}
            onClick={() => look("one")}
          >
            One employer
          </button>
          <button
            type="button"
            aria-pressed={scope === "all"}
            onClick={() => look("all")}
          >
            All {employerBoards.length} employers
          </button>
        </div>
        <div
          className={
            scope === "all" ? "stu-filters stu-filters-all" : "stu-filters"
          }
        >
          {scope === "one" && (
            <label>
              Employer or marketplace
              <select
                value={board}
                onChange={(e) => {
                  setBoard(e.target.value as Board);
                  setLimit(pageSize);
                }}
              >
                {Object.entries(boards).map(([id, b]) => (
                  <option key={id} value={id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            Role title
            <input
              type="search"
              value={query}
              maxLength={150}
              onChange={(e) => {
                setQuery(e.target.value);
                setLimit(pageSize);
              }}
              placeholder="Search titles"
            />
          </label>
          <label>
            Location
            <input
              type="search"
              value={location}
              maxLength={80}
              onChange={(e) => {
                setLocation(e.target.value);
                setLimit(pageSize);
              }}
              placeholder="City, country or remote"
            />
          </label>
        </div>
        {ask.target && titleWords(ask.target).join(" ") !== words.join(" ") && (
          <button
            className="stu-text"
            onClick={() => {
              setQuery(ask.target);
              setLimit(pageSize);
            }}
          >
            <Search size={14} /> Use my target · {ask.target}
          </button>
        )}
        {scope === "all" && !searchKey ? (
          <p role="status">Type a role title to search every employer.</p>
        ) : !outcome || typing ? (
          <p role="status">
            {scope === "all"
              ? "Reading " + employerBoards.length + " employer job boards…"
              : "Reading published openings…"}
          </p>
        ) : outcome.kind === "failed" ? (
          <p role="alert">
            {outcome.message}{" "}
            <button className="stu-text" onClick={() => setRetry((v) => v + 1)}>
              Retry
            </button>
          </p>
        ) : found ? (
          <>
            <p className="stu-found" aria-live="polite">
              {searchSummary(found, words, place, order)}
              {found.closest && found.jobs.length > 0
                ? " These are the closest roles by " + order + " instead."
                : found.matching > found.jobs.length
                  ? " The closest " +
                    count(found.jobs.length) +
                    " are listed, with employers taking turns among roles that are equally close."
                  : found.jobs.length > 1 && ranked
                    ? " Listed " + closestFirst + "."
                    : ""}
              {found.jobs.length === 0 &&
                (words.length > 0 || place) &&
                " Try a broader title or place."}
              {found.missed.length > 0 &&
                " Not reached this time: " + found.missed.join(", ") + "."}
            </p>
            {(found.closest || (found.jobs.length === 0 && !!place)) && (
              <div className="stu-actions">
                {found.closest && (
                  <button
                    type="button"
                    className="stu-outline"
                    onClick={clearTitle}
                  >
                    Clear the title
                  </button>
                )}
                {found.jobs.length === 0 && !!place && (
                  <button
                    type="button"
                    className="stu-outline"
                    onClick={() => {
                      setLocation("");
                      setLimit(pageSize);
                    }}
                  >
                    Clear the location
                  </button>
                )}
              </div>
            )}
            <Openings
              jobs={found.jobs}
              limit={limit}
              more={() => setLimit((l) => l + pageSize)}
              work={work}
              pending={pending}
              onSave={(job) => void getPosting(job)}
            />
            <p className="stu-research-note">
              Read from the employers’ public job boards at{" "}
              {new Date(found.readAt).toLocaleTimeString([], {
                hour: "numeric",
                minute: "2-digit",
              })}
              . Only job titles are compared here, because not every board
              publishes its posting text. Choose One employer to have the
              postings themselves read for your skills.
            </p>
          </>
        ) : (
          <>
            <p className="stu-found" aria-live="polite">
              {boardSummary(
                at,
                boardJobs.length,
                placed.length,
                matches.length,
                words,
                place,
              )}
              {matches.length > 1 && " Listed " + closestFirst + "."}
              {others.length > 0 &&
                " The " +
                  (others.length === 1
                    ? "one opening"
                    : count(others.length) + " openings") +
                  " " +
                  at +
                  (place ? " in that place" : "") +
                  (others.length === 1 ? " is" : " are") +
                  " listed below instead" +
                  (others.length > 1 ? ", " + closestFirst : "") +
                  "."}
              {outcome.kind === "board" && outcome.titlesOnly && (
                <>
                  {" "}
                  The text of these postings could not be read just now, so
                  only their titles were compared.{" "}
                  <button
                    type="button"
                    className="stu-text"
                    onClick={() => setRetry((v) => v + 1)}
                  >
                    Read again
                  </button>
                </>
              )}
            </p>
            {boardJobs.length > 0 && matches.length === 0 && (
              <div className="stu-actions">
                {/* This board has nothing under that title: every other employer may. */}
                {words.length > 0 && employerBoards.includes(board) && (
                  <button
                    type="button"
                    className="stu-outline"
                    onClick={() => look("all")}
                  >
                    <Search size={14} /> Search all {employerBoards.length}{" "}
                    employers
                  </button>
                )}
                {words.length > 0 && placed.length > 0 && (
                  <button
                    type="button"
                    className="stu-outline"
                    onClick={clearTitle}
                  >
                    Clear the title
                  </button>
                )}
                {placed.length === 0 && (
                  <button
                    type="button"
                    className="stu-outline"
                    onClick={() => {
                      setLocation("");
                      setLimit(pageSize);
                    }}
                  >
                    Clear the location
                  </button>
                )}
              </div>
            )}
            <Openings
              jobs={matches.length ? matches : others}
              limit={limit}
              more={() => setLimit((l) => l + pageSize)}
              work={work}
              pending={pending}
              onSave={(job) => void getPosting(job)}
            />
            {boardJobs.length === 0 && (
              <p>Try another employer. You can also add a role below.</p>
            )}
          </>
        )}
        <p className="stu-research-note">
          {ranked
            ? "To put the closest openings first, Tayo’s server receives your target role and the names of the skills and fields found in your résumé. The résumé text stays in this browser."
            : "Add a target role or a résumé in Career map and Tayo puts the closest openings first, each with the reason."}{" "}
          Tayo does not apply for you and does not promise interviews or
          offers.
        </p>
        <details>
          <summary>How the order is decided</summary>
          <p>
            First come openings whose title holds every word of your target
            role, then titles in the same field, then openings that name skills
            found in your résumé. The reason is written under each opening, and
            an opening with no reason shares nothing Tayo could find.
          </p>
          <p>
            For one employer, your skills are looked for in the title, the
            department and the posting’s own text. The employer’s name and any
            sentence that most of its postings repeat, such as its description
            of itself, are left out. Among titles that are equally close, the
            posting that names more of your skills comes first.
          </p>
          <p>
            Across all {employerBoards.length} employers only titles are
            compared, so every employer is judged on the same thing.{" "}
            {otherSources.join(" and ")} list work from many companies, so
            they are read under One employer only.
          </p>
          <p>
            Tayo recognises {skillNames.length} skills by name. A skill outside
            that list is not counted. Openings change daily, so open the
            posting before you apply.
          </p>
        </details>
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
