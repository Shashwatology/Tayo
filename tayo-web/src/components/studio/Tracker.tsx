"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Download,
  FileCheck,
  Send,
} from "lucide-react";
import { GoogleActions } from "@/components/account/GoogleActions";
import { writeWithClaude } from "@/lib/ai/browser";
import { ClaudeAction, useClaude } from "./ClaudeAssist";
import { PostingFacts } from "./PostingFacts";
import {
  fitNotes,
  letter,
  match,
  matchesTerms,
  outcomes,
  rankedEvidence,
  stages,
  unknownIn,
  type Application,
  type Stage,
  type Workspace,
} from "@/lib/studio/model";
import { download } from "@/lib/studio/files";

function SubjectPacket({
  work,
  app,
  update,
  notify,
}: {
  work: Workspace;
  app: Application;
  update: (fields: Partial<Application>) => void;
  notify: (s: string) => void;
}) {
  const [draftKind, setDraftKind] = useState<
    "cover" | "referral" | "follow-up"
  >("cover");
  const claude = useClaude("The draft above is unchanged.");
  const [live, setLive] = useState<string | null>(null);
  const [earlier, setEarlier] = useState<
    Partial<Record<typeof draftKind, string>>
  >({});
  const editor = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (editor.current)
      editor.current.scrollTop =
        live === null ? 0 : editor.current.scrollHeight;
  }, [live]);
  const recipient = app.recipient ?? "";
  const text = app.role + " " + app.description;
  const comparison = match(work.source, text, app.company);
  const excerpts = rankedEvidence(work.source, text, app.company);
  const unknown = unknownIn(app);
  const notes = work.source ? fitNotes(work.source, app) : [];
  const draft = app.drafts?.[draftKind] ?? letter(work, app, draftKind);
  const claudeKinds = app.claudeDrafts ?? [];
  async function write() {
    const kind = draftKind;
    const own = claudeKinds.includes(kind) ? undefined : app.drafts?.[kind];
    const result = await claude.run((signal) =>
      writeWithClaude(
        {
          path: "draft",
          body: {
            kind,
            name: work.name,
            resume: work.source,
            job: {
              role: app.role,
              company: app.company,
              location: app.location,
              description: app.description,
            },
          },
        },
        setLive,
        signal,
      ),
    );
    setLive(null);
    if (!result) return;
    const written = result.text.trim();
    if (!written) {
      claude.setNote(
        "Claude returned an empty draft. The draft above is unchanged.",
      );
      return;
    }
    if (own !== undefined) setEarlier({ ...earlier, [kind]: own });
    update({
      drafts: { ...app.drafts, [kind]: written.slice(0, 9000) },
      claudeDrafts: [...claudeKinds.filter((k) => k !== kind), kind],
    });
    claude.setNote(
      written.length > 9000
        ? "Claude’s draft was trimmed to the 9,000-character limit."
        : result.truncated
          ? "Claude ran out of room, so this draft may be cut off."
          : "",
    );
  }
  function restore() {
    const drafts = { ...app.drafts };
    const previous = earlier[draftKind];
    if (previous === undefined) delete drafts[draftKind];
    else drafts[draftKind] = previous;
    update({
      drafts,
      claudeDrafts: claudeKinds.filter((k) => k !== draftKind),
    });
    setEarlier({ ...earlier, [draftKind]: undefined });
    claude.setNote("");
  }
  const cv = [
    work.name || "Candidate résumé",
    app.role + " · " + app.company,
    "",
    "Relevant experience",
    ...excerpts.map((s) => "• " + s),
    "",
    "Full source résumé",
    work.source,
  ].join("\n");
  const evidenceDescription =
    comparison.coverage === null
      ? "Tayo recognised no requirement in this posting to compare."
      : comparison.found.length +
        " of the " +
        comparison.total +
        " requirements Tayo recognised in this posting appear in your résumé.";
  return (
    <>
      <section className="stu-panel">
        <div className="stu-panel-title">
          <h2>Application packet</h2>
          <FileCheck size={19} />
        </div>
        <p>{evidenceDescription}</p>
        <div className="stu-pills">
          {comparison.found.map((s) => (
            <span key={s}>{s} ✓</span>
          ))}
        </div>
        {comparison.gaps.length > 0 && (
          <p>
            <b>Study or verify</b> · {comparison.gaps.join(", ")}
          </p>
        )}
        {unknown.length > 0 && (
          <p>
            <b>
              {unknown.length === 1
                ? "1 term not recognised"
                : unknown.length + " terms not recognised"}
            </b>{" "}
            · {unknown.join(", ")}. Tayo does not know{" "}
            {unknown.length === 1 ? "this term" : "these terms"}, so the count
            above leaves {unknown.length === 1 ? "it" : "them"} out. Check{" "}
            {unknown.length === 1 ? "it" : "them"} against your own experience.
          </p>
        )}
        {notes.map((note) => (
          <p key={note}>{note}</p>
        ))}
        <details>
          <summary>Review job description</summary>
          <p className="stu-preserve">
            {app.description || "Open the employer posting for details."}
          </p>
        </details>
        {excerpts.length > 0 && (
          <details>
            <summary>Review matched résumé excerpts</summary>
            <ul>
              {excerpts.map((q) => (
                <li key={q}>{q}</li>
              ))}
            </ul>
          </details>
        )}
        <label>
          CV version
          <input
            value={app.cvVersion}
            maxLength={60}
            onChange={(e) => update({ cvVersion: e.target.value })}
            placeholder="e.g. Backend CV v2"
          />
        </label>
        <button
          className="stu-outline"
          disabled={!work.source}
          onClick={() => download("Tayo-tailored-CV.txt", cv)}
        >
          <Download size={15} /> Download ATS text résumé
        </button>
      </section>
      <section className="stu-panel">
        <div className="stu-panel-title">
          <h2>Letters &amp; outreach</h2>
          <Send size={18} />
        </div>
        <div className="stu-pair">
          <label>
            Draft type
            <select
              value={draftKind}
              disabled={claude.busy}
              onChange={(e) => {
                setDraftKind(e.target.value as typeof draftKind);
                claude.setNote("");
              }}
            >
              <option value="cover">Cover letter</option>
              <option value="referral">Referral request</option>
              <option value="follow-up">Recruiter follow-up</option>
            </select>
          </label>
          <label>
            Recruiter email (optional)
            <input
              type="email"
              value={recipient}
              maxLength={254}
              onChange={(e) => update({ recipient: e.target.value })}
            />
          </label>
        </div>
        <label>
          Edit draft
          <textarea
            ref={editor}
            rows={7}
            value={live ?? draft}
            readOnly={claude.busy}
            maxLength={9000}
            onChange={(e) =>
              update({ drafts: { ...app.drafts, [draftKind]: e.target.value } })
            }
          />
        </label>
        {claudeKinds.includes(draftKind) && !claude.busy && (
          <p className="stu-mark">
            Written by Claude from your résumé and this job description. Check
            every fact before you send it.{" "}
            <button type="button" className="stu-text" onClick={restore}>
              {earlier[draftKind] === undefined
                ? "Use the standard draft"
                : "Bring back my earlier draft"}
            </button>
          </p>
        )}
        <ClaudeAction
          claude={claude}
          label="Write with Claude"
          sends="This sends your name, your résumé text and this role’s details and job description through Tayo’s server to Anthropic’s Claude to write the draft."
          unavailable={
            work.source ? "" : "Add your résumé in Career map first."
          }
          onStart={() => void write()}
        />
        <div className="stu-actions">
          <button
            className="stu-outline"
            onClick={() => download("Tayo-" + draftKind + ".txt", draft)}
          >
            Download letter
          </button>
          <a
            className="stu-outline"
            href={
              "mailto:" +
              encodeURIComponent(recipient) +
              "?subject=" +
              encodeURIComponent(app.role + " at " + app.company) +
              "&body=" +
              encodeURIComponent(draft)
            }
          >
            Open email draft <ArrowUpRight size={14} />
          </a>
        </div>
        <GoogleActions
          company={app.company}
          role={app.role}
          recipient={recipient}
          draft={draft}
          onStatus={(s) => {
            const stage = stages.find((x) => x.toLowerCase() === s);
            if (stage) {
              update({ stage });
              notify("Tracker updated to " + stage + ".");
            }
          }}
        />
      </section>
    </>
  );
}
function exportReminder(app: Application) {
  const date = new Date(app.followUp + "T09:00:00");
  if (!Number.isFinite(date.getTime())) return;
  const day = (d: Date) =>
    [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0"),
    ].join("");
  const next = new Date(date);
  next.setDate(next.getDate() + 1);
  const escaped = (s: string) =>
    s
      .replace(/\\/g, "\\\\")
      .replace(/[\r\n]+/g, "\\n")
      .replace(/[,;]/g, (m) => "\\" + m);
  const stamp = new Date()
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
  const event = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Tayo//Candidate Studio//EN",
    "BEGIN:VEVENT",
    "UID:" + escaped(app.id.replace(/[^\w-]/g, "_")) + "-followup@tayo",
    "DTSTAMP:" + stamp,
    "DTSTART;VALUE=DATE:" + day(date),
    "DTEND;VALUE=DATE:" + day(next),
    "SUMMARY:" + escaped("Follow up · " + app.role + " at " + app.company),
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
  download("Tayo-follow-up.ics", event, "text/calendar;charset=utf-8");
}
export function Tracker({
  work,
  selected,
  setSelected,
  update,
  discover,
  prepare,
  notify,
}: {
  work: Workspace;
  selected: string;
  setSelected: (id: string) => void;
  update: (id: string, fields: Partial<Application>) => void;
  discover: () => void;
  prepare: (id: string) => void;
  notify: (s: string) => void;
}) {
  const [filter, setFilter] = useState<Stage | "All">("All");
  const [minCtc, setMinCtc] = useState("");
  const [notice, setNotice] = useState("");
  const [city, setCity] = useState("");
  const [group, setGroup] = useState<"cvVersion" | "channel">("cvVersion");
  const list = work.applications.filter(
    (a) =>
      (filter === "All" || a.stage === filter) &&
      matchesTerms(a, minCtc, notice, city),
  );
  const app = list.find((a) => a.id === selected) ?? list[0];
  const groups = outcomes(work.applications, group);
  if (!work.applications.length)
    return (
      <div className="stu-panel stu-empty">
        <FileCheck size={30} />
        <h2>Your first application</h2>
        <p>
          Save an employer opening or paste a posting to build the application
          packet and track its outcome.
        </p>
        <button className="stu-btn" onClick={discover}>
          Find a role <ArrowRight size={15} />
        </button>
      </div>
    );
  return (
    <>
      <section className="stu-panel">
        <div className="stu-panel-title">
          <h2>Pipeline</h2>
          <span className="stu-meta">{work.applications.length} roles</span>
        </div>
        <div className="stu-stage-filters" aria-label="Filter by stage">
          {(["All", ...stages] as const).map((s) => (
            <button
              key={s}
              aria-pressed={s === filter}
              onClick={() => setFilter(s)}
            >
              {s}{" "}
              <small>
                {s === "All"
                  ? work.applications.length
                  : work.applications.filter((a) => a.stage === s).length}
              </small>
            </button>
          ))}
        </div>
        <details>
          <summary>Filter by CTC, notice period or location</summary>
          <div className="stu-filters">
            <label>
              Minimum CTC (₹ lakh)
              <input
                type="number"
                min={0}
                step="0.01"
                value={minCtc}
                onChange={(e) => setMinCtc(e.target.value)}
              />
            </label>
            <label>
              My notice period (days)
              <input
                type="number"
                min={0}
                step={1}
                value={notice}
                onChange={(e) => setNotice(e.target.value)}
              />
            </label>
            <label>
              Location contains
              <input value={city} onChange={(e) => setCity(e.target.value)} />
            </label>
          </div>
          <small>
            A CTC or notice filter includes only roles with the corresponding
            employer term recorded.
          </small>
        </details>
        {list.map((a) => (
          <button
            className="stu-pick"
            aria-pressed={a.id === app.id}
            key={a.id}
            onClick={() => setSelected(a.id)}
          >
            <span>
              <strong>{a.role}</strong>
              <small>{a.company}</small>
            </span>
            <span>{a.stage} →</span>
          </button>
        ))}
        {!list.length && <p>No roles match these filters.</p>}
      </section>
      {app && (
        <>
          <section className="stu-panel">
            <div className="stu-panel-title">
              <div>
                <span className="stu-meta">{app.company}</span>
                <h2>{app.role}</h2>
              </div>
              {app.url && (
                <a
                  className="stu-icon"
                  href={app.url}
                  aria-label="Open employer application form"
                  rel="noreferrer"
                  target="_blank"
                >
                  <ArrowUpRight size={18} />
                </a>
              )}
            </div>
            <div className="stu-pair">
              <label>
                Application stage
                <select
                  value={app.stage}
                  onChange={(e) =>
                    update(app.id, { stage: e.target.value as Stage })
                  }
                >
                  {stages.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <label>
                Follow-up date
                <input
                  type="date"
                  value={app.followUp}
                  onChange={(e) => update(app.id, { followUp: e.target.value })}
                />
              </label>
            </div>
            <div className="stu-actions">
              <button className="stu-btn" onClick={() => prepare(app.id)}>
                Prepare for interview <ArrowRight size={15} />
              </button>
              <button
                className="stu-outline"
                disabled={!app.followUp}
                onClick={() => exportReminder(app)}
              >
                <CalendarDays size={15} /> Export reminder
              </button>
            </div>
            <PostingFacts facts={app} update={(f) => update(app.id, f)} />
          </section>
          <SubjectPacket
            key={app.id}
            work={work}
            app={app}
            update={(f) => update(app.id, f)}
            notify={notify}
          />
        </>
      )}
      <section className="stu-panel">
        <h2>Callback outcomes</h2>
        <p>
          Callback rate counts submitted roles that reached assessment,
          interview or offer. A later rejection keeps the earlier callback.
        </p>
        <label>
          Group outcomes by
          <select
            aria-label="Group outcomes by"
            value={group}
            onChange={(e) => setGroup(e.target.value as typeof group)}
          >
            <option value="cvVersion">CV version</option>
            <option value="channel">Application channel</option>
          </select>
        </label>
        {groups.map((row) => (
          <div key={row.name} className="stu-ledger">
            <strong>{row.name}</strong>
            <span>
              {row.callbacks} {row.callbacks === 1 ? "callback" : "callbacks"} /{" "}
              {row.submitted} submitted · {row.rate}%
            </span>
          </div>
        ))}
        {!groups.length && (
          <small>Record an application stage to see results.</small>
        )}
      </section>
    </>
  );
}
