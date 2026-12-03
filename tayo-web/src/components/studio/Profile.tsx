"use client";
import { useId, useState } from "react";
import { ArrowRight, FileUp, Fingerprint, Route, Trash2 } from "lucide-react";
import {
  directions,
  emptyStory,
  evidence,
  type Workspace,
} from "@/lib/studio/model";
import { readResume } from "@/lib/studio/files";
import { useTayoAccount } from "@/lib/account/client";
import { GitHubEvidence } from "./GitHubEvidence";
import { loginIn } from "@/lib/studio/github";
import {
  CompanySheet,
  useCompanySheet,
  type SheetRequest,
} from "./CompanySheet";

/** The sheet is asked for by name, target and the names of skills and fields. The résumé text stays here. */
function sheetRequest(source: string, name: string, target: string): SheetRequest {
  return {
    name,
    target,
    // The server takes at most sixty names.
    skills: evidence(source)
      .map((skill) => skill.name)
      .slice(0, 60),
    tracks: directions(source).map(({ track }) => track.name),
  };
}

export function Profile({
  work,
  suggestedName,
  change,
  discover,
  notify,
}: {
  work: Workspace;
  suggestedName: string;
  change: (part: Partial<Workspace>) => void;
  discover: () => void;
  notify: (s: string) => void;
}) {
  const [source, setSource] = useState(work.source);
  const [sourceName, setSourceName] = useState(work.sourceName);
  const [name, setName] = useState(work.name || suggestedName);
  const [target, setTarget] = useState(work.target);
  const [busy, setBusy] = useState(false);
  const [story, setStory] = useState({ ...emptyStory });
  const { user } = useTayoAccount();
  const storyId = useId();
  const sheet = useCompanySheet(
    user ? { uid: user.uid, email: user.email ?? "" } : null,
  );
  const citations = evidence(work.source);
  const paths = directions(work.source);
  async function upload(file?: File) {
    if (!file) return;
    setBusy(true);
    try {
      setSource(await readResume(file));
      setSourceName(file.name.slice(0, 250));
      notify("Résumé extracted. Review the text and build your map.");
    } catch (e) {
      notify(e instanceof Error ? e.message : "The résumé could not be read.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="stu-grid">
        <form
          className="stu-panel"
          onSubmit={(e) => {
            e.preventDefault();
            if (!source.trim()) return;
            change({
              source: source.trim(),
              name: name.trim(),
              target: target.trim(),
              sourceName: sourceName || "Pasted résumé",
            });
            notify("Career map updated.");
            sheet.prepare(
              sheetRequest(source.trim(), name.trim(), target.trim()),
              { noteResume: true },
            );
          }}
        >
          <div className="stu-panel-title">
            <h2>Master profile</h2>
            <Fingerprint aria-hidden="true" />
          </div>
          <div className="stu-pair">
            <label>
              Your name
              <input
                value={name}
                maxLength={100}
                autoComplete="name"
                placeholder="Your full name"
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label>
              Target role
              <input
                value={target}
                maxLength={150}
                placeholder="e.g. Software engineer"
                onChange={(e) => setTarget(e.target.value)}
              />
            </label>
          </div>
          <label className="stu-upload">
            <FileUp size={24} />
            <strong>
              {busy ? "Reading your file…" : sourceName || "Choose a résumé"}
            </strong>
            <span>Text-based PDF, TXT or MD · 5 MB</span>
            <input
              aria-label="Choose a résumé file"
              type="file"
              accept=".pdf,.txt,.md"
              disabled={busy}
              onChange={(e) => {
                void upload(e.currentTarget.files?.[0]);
                e.currentTarget.value = "";
              }}
            />
          </label>
          <label>
            Source text
            <textarea
              required
              rows={5}
              value={source}
              maxLength={60000}
              placeholder="Or paste your résumé here. Review extracted line breaks and contact details."
              onChange={(e) => setSource(e.target.value)}
            />
          </label>
          <GitHubEvidence login={loginIn(source)} add={line => {
            const updated = [source.trim(), line].filter(Boolean).join("\n\n");
            if (source.includes(line) || updated.length > 60000) return false;
            setSource(updated);
            return true;
          }} />
          <button className="stu-btn" disabled={busy || !source.trim()}>
            Build career map <ArrowRight size={16} />
          </button>
          <p className="stu-sheet-note">
            Building the map also prepares your company sheet. For that,
            Tayo’s server receives your name, target role and the names of the
            skills and fields found in your résumé. The résumé text stays in
            this browser.
          </p>
        </form>
        <aside className="stu-aside">
          <Route size={26} />
          <h2>Your next move</h2>
          <p>
            {work.source
              ? "Compare your evidence with a real opening, then save the role to start a tailored application."
              : "Start with the work you can show. Tayo uses that evidence to suggest paths and prepare each application."}
          </p>
          <div className="stu-ledger">
            <span>Profile skills</span>
            <strong>{citations.length}</strong>
          </div>
          <div className="stu-ledger">
            <span>STAR stories</span>
            <strong>{work.stories.length}</strong>
          </div>
          <div className="stu-ledger">
            <span>Tracked roles</span>
            <strong>{work.applications.length}</strong>
          </div>
          <button className="stu-text" onClick={discover}>
            Find a role <ArrowRight size={15} />
          </button>
        </aside>
      </div>
      <CompanySheet
        sheet={sheet}
        hasResume={!!work.source}
        onPrepare={() =>
          sheet.prepare(sheetRequest(work.source, work.name, work.target), {
            noteResume: true,
          })
        }
      />
      {work.source && (
        <section className="stu-panel">
          <div className="stu-panel-title">
            <h2>Paths in your résumé</h2>
            <span className="stu-meta">Source-linked suggestions</span>
          </div>
          {paths.length ? (
            <div className="stu-paths">
              {paths.map(({ track, lines, task, resource }) => (
                <article key={track.name}>
                  <h3>{track.name}</h3>
                  {lines[0] && <blockquote>{lines[0]}</blockquote>}
                  <p>{task}</p>
                  <a href={resource} target="_blank" rel="noreferrer">
                    Study resource ↗
                  </a>
                </article>
              ))}
            </div>
          ) : (
            <p>
              Tayo did not find a line of work in your résumé yet. A job
              title, such as “Software developer intern”, or three skills from
              one field add a path here. You can still compare your experience
              with a pasted job description in the tracker.
            </p>
          )}
          {citations.length > 0 && (
            <>
              <h3 className="stu-skills-title">
                Skills Tayo found in your résumé
              </h3>
              <div className="stu-pills" aria-label="Skills found in your résumé">
                {citations.map((skill) => (
                  <span key={skill.name}>{skill.name}</span>
                ))}
              </div>
            </>
          )}
          {citations.length > 0 && (
            <details>
              <summary>Inspect {citations.length} skill citations</summary>
              <dl className="stu-citations">
                {citations.map((s) => (
                  <div key={s.name}>
                    <dt>{s.name}</dt>
                    <dd>{s.excerpt}</dd>
                  </div>
                ))}
              </dl>
            </details>
          )}
        </section>
      )}
      <section className="stu-panel">
        <div className="stu-panel-title">
          <h2>STAR story bank</h2>
          <span className="stu-meta">{work.stories.length} saved</span>
        </div>
        {work.stories.map((s) => (
          <details key={s.id}>
            <summary>{s.title}</summary>
            {(["situation", "task", "action", "result"] as const).map((k) => (
              <p key={k}>
                <b>{k[0].toUpperCase() + k.slice(1)}</b> · {s[k]}
              </p>
            ))}
            <button
              className="stu-text"
              onClick={() => {
                change({ stories: work.stories.filter((t) => t.id !== s.id) });
                notify("Story removed.");
              }}
            >
              <Trash2 size={14} /> Remove story
            </button>
          </details>
        ))}
        <details>
          <summary>Add an experience story</summary>
          <form
            className="stu-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (work.stories.length >= 50) {
                notify("The story bank holds 50 stories.");
                return;
              }
              change({
                stories: [
                  ...work.stories,
                  { ...story, id: crypto.randomUUID() },
                ],
              });
              setStory({ ...emptyStory });
              notify("Story saved.");
            }}
          >
            {Object.keys(emptyStory).map((key) => {
              const field = key as keyof typeof emptyStory;
              return (
                <label key={field} htmlFor={storyId + field}>
                  {field[0].toUpperCase() + field.slice(1)}
                  <input
                    id={storyId + field}
                    required
                    maxLength={field === "title" ? 120 : 1000}
                    value={story[field]}
                    onChange={(e) =>
                      setStory({ ...story, [field]: e.target.value })
                    }
                  />
                </label>
              );
            })}
            <button className="stu-btn">Save story</button>
          </form>
        </details>
      </section>
    </>
  );
}
