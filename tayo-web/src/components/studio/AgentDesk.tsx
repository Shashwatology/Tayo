"use client";

import { useState } from "react";
import {
  Network,
  Search,
  PanelsTopLeft,
  CalendarDays,
  FolderGit2,
  Mail,
} from "lucide-react";
import { GoogleActions } from "@/components/account/GoogleActions";
import { useTayoAccount } from "@/lib/account/client";
import { tailorWithClaude, writeWithClaude } from "@/lib/ai/browser";
import type { Tailored } from "@/lib/ai/wire";
import {
  fitNotes,
  letter,
  match,
  prepPlan,
  rankedEvidence,
  resumeDraft,
  type Application,
  type Workspace,
} from "@/lib/studio/model";
import {
  googleCalendarLink,
  interviewFile,
  interviewStart,
} from "@/lib/studio/calendar";
import { download } from "@/lib/studio/files";
import { ClaudeAction, useClaude } from "./ClaudeAssist";

import { agentRoles as roles } from "@/lib/studio/agents";
type Role = (typeof roles)[number];
const icons = {
  Outreach: Mail,
  Research: Search,
  "Résumé Design": PanelsTopLeft,
  Scheduler: CalendarDays,
  "Evidence Check": FolderGit2,
};

function ResumeDesigner({ work, job }: { work: Workspace; job?: Application }) {
  // Every field starts from what the résumé itself says. Nothing here is taken from the job posting.
  const [start] = useState(() => resumeDraft(work, job));
  const [name, setName] = useState(start.name);
  const [headline, setHeadline] = useState(start.headline);
  const [contact, setContact] = useState(start.contact);
  const [education, setEducation] = useState(start.education);
  const [experience, setExperience] = useState(start.experience);
  const [skills, setSkills] = useState(start.skills);
  const [message, setMessage] = useState("");
  const [summary, setSummary] = useState(start.summary);
  const [tailored, setTailored] = useState<Tailored | null>(null);
  const claude = useClaude("Your résumé fields are unchanged.");

  async function tailor() {
    if (!job) return;
    const result = await claude.run((signal) =>
      tailorWithClaude(
        {
          resume: work.source,
          job: {
            role: job.role,
            company: job.company,
            location: job.location,
            description: job.description,
          },
        },
        signal,
      ),
    );
    if (result) setTailored(result);
  }

  function print() {
    const win = window.open("", "_blank");
    if (!win) {
      setMessage("Allow the print window to export the résumé.");
      return;
    }
    win.opener = null;
    const d = win.document;
    d.title = name + " — Résumé";
    d.documentElement.lang = "en";
    const css = d.createElement("style");
    css.textContent =
      "@page{size:A4;margin:19mm}body{margin:auto;max-width:174mm;color:#202b29;font:11pt/1.5 Arial,sans-serif}h1{font:bold 29pt Georgia,serif;margin:0}h2{color:#24564d;font-size:11pt;text-transform:uppercase;letter-spacing:1px;border-bottom:1px solid #aab8ae;padding-bottom:3pt;break-after:avoid}p{margin:3pt 0;white-space:pre-line;overflow-wrap:anywhere}header{border-bottom:2pt solid #24564d;padding-bottom:9pt;margin-bottom:18pt}";
    d.head.append(css);
    const header = d.createElement("header");
    const title = d.createElement("h1");
    title.textContent = name.trim();
    header.append(title);
    for (const text of [headline, contact].filter(Boolean)) {
      const line = d.createElement("p");
      line.textContent = text;
      header.append(line);
    }
    d.body.append(header);
    for (const [label, text] of [
      ["Summary", summary],
      ["Projects & experience", experience],
      ["Education", education],
      ["Skills", skills],
    ]) {
      if (!text.trim()) continue;
      const heading = d.createElement("h2");
      heading.textContent = label;
      const body = d.createElement("p");
      body.textContent = text.trim();
      d.body.append(heading, body);
    }
    win.focus();
    win.print();
  }
  return (
    <section className="stu-panel">
      <h2>Design your résumé</h2>
      <p>
        These fields are read from your résumé: your name, contact line,
        each job with its employer and dates, education and your own skills
        list. With a saved opportunity chosen, the bullets that show what it
        asks for come first in each job. Check every field before saving a
        PDF.
      </p>
      <div className="stu-pair">
        <label>
          Name
          <input
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label>
          Professional headline
          <input
            maxLength={160}
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
          />
        </label>
      </div>
      <label>
        Contact line
        <input
          value={contact}
          maxLength={250}
          onChange={(e) => setContact(e.target.value)}
        />
      </label>
      <label>
        Summary (optional)
        <textarea
          value={summary}
          rows={2}
          maxLength={1000}
          onChange={(e) => setSummary(e.target.value)}
        />
      </label>
      <label>
        Projects and experience
        <textarea
          value={experience}
          rows={7}
          maxLength={60000}
          onChange={(e) => setExperience(e.target.value)}
        />
      </label>
      <ClaudeAction
        claude={claude}
        label="Tailor with Claude"
        sends="This sends your résumé text and this role’s details and job description through Tayo’s server to Anthropic’s Claude to tailor the summary and bullets."
        unavailable={
          !work.source
            ? "Add your résumé in Career map first."
            : job
              ? ""
              : "Choose a saved opportunity above to tailor with Claude."
        }
        onStart={() => void tailor()}
      />
      {tailored && (
        <div className="stu-note">
          <span className="stu-meta">Written by Claude</span>
          <h3>Tailored summary and bullets</h3>
          <p>{tailored.summary}</p>
          <ul className="stu-sourced">
            {tailored.bullets.map((bullet, index) => (
              <li key={index + bullet.text}>
                {bullet.text}
                {bullet.sources.map((source, line) => (
                  <small key={line + source}>
                    From your résumé: “{source}”
                  </small>
                ))}
              </li>
            ))}
          </ul>
          {tailored.bullets.length === 0 && (
            <p>
              {tailored.dropped
                ? "None of Claude’s bullets could be traced to a line in your résumé, so none are shown."
                : "Claude wrote no bullets for this job."}
            </p>
          )}
          {tailored.dropped > 0 && tailored.bullets.length > 0 && (
            <p>
              {tailored.dropped === 1
                ? "1 bullet was left out because its source line was not found in your résumé."
                : tailored.dropped +
                  " bullets were left out because their source lines were not found in your résumé."}
            </p>
          )}
          {tailored.gaps.length > 0 && (
            <p>
              <b>The job asks for, your résumé does not show</b> ·{" "}
              {tailored.gaps.join(", ")}
            </p>
          )}
          <p>
            Tayo checked that each quoted line is in your résumé. It cannot
            check that a bullet says the same thing, so read each pair.
          </p>
          <button
            type="button"
            className="stu-outline"
            disabled={!tailored.bullets.length}
            onClick={() => {
              setSummary(tailored.summary);
              setExperience(
                tailored.bullets
                  .map((bullet) => "• " + bullet.text)
                  .join("\n"),
              );
              setMessage(
                "Claude’s summary and bullets are in the fields above. Edit them there.",
              );
            }}
          >
            Replace summary and experience with these
          </button>
        </div>
      )}
      <label>
        Education
        <textarea
          value={education}
          rows={2}
          onChange={(e) => setEducation(e.target.value)}
        />
      </label>
      <label>
        Skills
        <input value={skills} onChange={(e) => setSkills(e.target.value)} />
      </label>
      <button
        className="stu-btn"
        onClick={print}
        disabled={!name.trim() || !experience.trim()}
      >
        Print or save PDF
      </button>
      <span role="status">{message}</span>
    </section>
  );
}

function OutreachDraft({
  work,
  job,
  focus,
}: {
  work: Workspace;
  job: Application;
  focus: "calendar" | "outreach";
}) {
  const claude = useClaude("The standard referral draft is unchanged.");
  const [live, setLive] = useState<string | null>(null);
  const [written, setWritten] = useState("");
  const { user } = useTayoAccount();
  const [when, setWhen] = useState("");
  const [copied, setCopied] = useState("");
  const saved = job.drafts?.referral;
  const draft = written || saved || letter(work, job, "referral");
  const start = interviewStart(when);

  async function write() {
    const result = await claude.run((signal) =>
      writeWithClaude(
        {
          path: "draft",
          body: {
            kind: "referral",
            name: work.name,
            resume: work.source,
            job: {
              role: job.role,
              company: job.company,
              location: job.location,
              description: job.description,
            },
          },
        },
        setLive,
        signal,
      ),
    );
    setLive(null);
    if (!result) return;
    if (!result.text.trim()) {
      claude.setNote(
        "Claude returned an empty draft. The standard referral draft is unchanged.",
      );
      return;
    }
    setWritten(result.text.trim());
    claude.setNote(
      result.truncated
        ? "Claude ran out of room, so this draft may be cut off."
        : "",
    );
  }
  return (
    <>
      {focus === "outreach" && (
        <>
          <ClaudeAction
            claude={claude}
            label="Write referral with Claude"
            sends="This sends your name, your résumé text and this role’s details and job description through Tayo’s server to Anthropic’s Claude to write the draft."
            unavailable={
              work.source ? "" : "Add your résumé in Career map first."
            }
            onStart={() => void write()}
          />
          {live !== null && <p className="stu-note stu-preserve">{live}</p>}
          {written && !claude.busy && (
            <p className="stu-mark">
              The Gmail message below started from a draft Claude wrote from
              your résumé and this job description. Check every fact before
              you send it. The draft is kept on this screen only.{" "}
              <button
                type="button"
                className="stu-text"
                onClick={() => setWritten("")}
              >
                {saved ? "Use the saved draft" : "Use the standard draft"}
              </button>
            </p>
          )}
        </>
      )}
      {focus === "outreach" && !user && (
        // Without an account the draft is still here to read, copy and send from the person's own mail.
        <div className="stu-note">
          <span className="stu-meta">Referral draft</span>
          <p className="stu-preserve">{draft}</p>
          <div className="stu-actions">
            <button
              type="button"
              className="stu-outline"
              onClick={() => {
                void navigator.clipboard
                  .writeText(draft)
                  .then(() => setCopied("Draft copied."))
                  .catch(() => setCopied("Select the text above to copy it."));
              }}
            >
              Copy draft
            </button>
            <a
              className="stu-outline"
              href={
                "mailto:" +
                encodeURIComponent(job.recipient ?? "") +
                "?subject=" +
                encodeURIComponent(job.role + " at " + job.company) +
                "&body=" +
                encodeURIComponent(draft)
              }
            >
              Open in your mail app
            </a>
          </div>
          <span role="status">{copied}</span>
          <p>
            Tayo sends nothing. Signing in under Account &amp; data adds
            sending from Gmail after you approve each message.
          </p>
        </div>
      )}
      {focus === "calendar" && !user && (
        <div className="stu-note">
          <span className="stu-meta">Without signing in</span>
          <label>
            Interview start on this device
            <input
              type="datetime-local"
              value={when}
              onChange={(e) => setWhen(e.target.value)}
            />
          </label>
          <div className="stu-actions">
            <button
              type="button"
              className="stu-outline"
              disabled={!start}
              onClick={() =>
                start &&
                download(
                  "Tayo-interview.ics",
                  interviewFile(job, start),
                  "text/calendar;charset=utf-8",
                )
              }
            >
              Download calendar file
            </button>
            {start ? (
              <a
                className="stu-outline"
                href={googleCalendarLink(job, start)}
                target="_blank"
                rel="noreferrer"
              >
                Open in Google Calendar ↗
              </a>
            ) : null}
          </div>
          <p>
            A one-hour event with no guests. The file opens in any calendar.
            Reading interview emails from your inbox needs sign-in under
            Account &amp; data.
          </p>
        </div>
      )}
      <GoogleActions
        company={job.company}
        role={job.role}
        recipient={job.recipient}
        draft={draft}
        focus={focus}
      />
    </>
  );
}

function RolePlan({
  work,
  job,
  setAgent,
  prepare,
}: {
  work: Workspace;
  job: Application;
  setAgent: (role: Role) => void;
  prepare: (id: string) => void;
}) {
  const posting = job.role + " " + job.description;
  const fit = match(work.source, posting, job.company);
  const evidence = rankedEvidence(work.source, posting, job.company).slice(0, 3);
  const notes = fitNotes(work.source, job);
  const interview = prepPlan(work.source, job);
  return (
    <section className="stu-panel" aria-label="Saved role plan">
      <h2>Review your plan</h2>
      <p>{job.role} at {job.company}</p>
      <div className="stu-note">
        <h3>Role fit and evidence</h3>
        {!work.source.trim() ? (
          <p>Add your résumé in Career map to compare your evidence with this role.</p>
        ) : (
          <>
            <p>
              {fit.total
                ? `Your résumé shows ${fit.found.length} of ${fit.total} recognised skills from the saved posting.`
                : "No recognised skills were found in the saved posting."}
            </p>
            {fit.found.length > 0 && <p><b>Shown in your résumé</b> · {fit.found.join(", ")}</p>}
            {fit.gaps.length > 0 && <p><b>Evidence gaps</b> · {fit.gaps.join(", ")}</p>}
            {evidence.map((line, index) => <blockquote key={index + line}>{line}</blockquote>)}
          </>
        )}
        {notes.map((note) => <p key={note}>{note}</p>)}
        <button type="button" className="stu-outline" onClick={() => setAgent("Résumé Design")}>
          Open résumé designer
        </button>
      </div>
      <div className="stu-note">
        <h3>Referral draft</h3>
        <p className="stu-preserve">{job.drafts?.referral || letter(work, job, "referral")}</p>
        <button type="button" className="stu-outline" onClick={() => setAgent("Outreach")}>
          Open outreach review
        </button>
      </div>
      <div className="stu-note">
        <h3>Interview practice</h3>
        <p>{interview.round}</p>
        <ul className="stu-sourced">
          {interview.prompts.slice(0, 3).map((prompt) => <li key={prompt}>{prompt}</li>)}
        </ul>
        <div className="stu-actions">
          <button type="button" className="stu-outline" onClick={() => prepare(job.id)}>
            Open interview prep
          </button>
          <button type="button" className="stu-outline" onClick={() => setAgent("Scheduler")}>
            Open interview scheduler
          </button>
        </div>
      </div>
    </section>
  );
}

export function AgentDesk({
  work,
  open,
  prepare,
}: {
  work: Workspace;
  open: (tab: "map" | "jobs") => void;
  prepare: (id: string) => void;
}) {
  const [agent, setAgent] = useState<Role>("Research");
  const [target, setTarget] = useState(work.applications[0]?.id || "");
  const job = work.applications.find((row) => row.id === target);
  const [designerRevision, setDesignerRevision] = useState(0);
  const [prepared, setPrepared] = useState(false);
  return (
    <>
      <section
        className="stu-panel stu-agent-panel"
        aria-label="Agent hierarchy"
      >
        <div className="stu-agent-tree">
          <h2 className="stu-head">
            <Network size={23} aria-hidden="true" />
            Tayo Head
          </h2>
          <ul className="stu-specialists" aria-label="Five specialist agents">
            {roles.map((role) => {
              const Icon = icons[role];
              return (
                <li key={role}>
                  <button
                    type="button"
                    aria-pressed={role === agent}
                    onClick={() => setAgent(role)}
                  >
                    <Icon size={20} aria-hidden="true" />
                    {role}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
        <p className="stu-desk-note">
          Build a plan from a saved role and your career map, then review it
          before opening the specialist tools.
        </p>
        <label>
          Saved opportunity
          <select
            value={target}
            onChange={(e) => {
              setTarget(e.target.value);
              setDesignerRevision((v) => v + 1);
              setPrepared(false);
            }}
          >
            <option value="">General résumé</option>
            {work.applications.map((row) => (
              <option key={row.id} value={row.id}>
                {row.role} · {row.company}
              </option>
            ))}
          </select>
        </label>
        <div className="stu-actions">
          <button
            type="button"
            className="stu-btn"
            disabled={!job || prepared}
            onClick={() => setPrepared(true)}
          >
            Build role plan
          </button>
          <span role="status">
            {prepared && job ? "Role plan ready." : !job ? "Choose a saved opportunity to start." : ""}
          </span>
        </div>
      </section>
      {prepared && job && <RolePlan work={work} job={job} setAgent={setAgent} prepare={prepare} />}
      <div hidden={agent !== "Résumé Design"}>
        <ResumeDesigner key={designerRevision} work={work} job={job} />
        <button
          type="button"
          className="stu-text"
          onClick={() => setAgent("Outreach")}
        >
          Next: prepare outreach for this role →
        </button>
      </div>
      {agent === "Research" && (
        <section className="stu-panel">
          <h2>Research opportunities</h2>
          <p>
            Read live employer boards or current marketplace projects. The
            openings closest to your target role and to your résumé come
            first, one employer at a time or across all 47, and each result
            includes its source.
          </p>
          <div className="stu-actions">
            <button className="stu-btn" onClick={() => open("jobs")}>
              Search published roles
            </button>
            <button
              type="button"
              className="stu-text"
              onClick={() => setAgent("Résumé Design")}
            >
              Next: design your résumé for a saved role →
            </button>
          </div>
        </section>
      )}
      {agent === "Evidence Check" && (
        <section className="stu-panel">
          <h2>Check the source</h2>
          <p>
            Attach a public GitHub repository to your career map. Tayo asks
            GitHub whether your account has commits in it and saves what
            GitHub shows. What it cannot confirm is saved as your own
            statement.
          </p>
          <button className="stu-btn" onClick={() => open("map")}>
            Open project evidence
          </button>
        </section>
      )}
      {(agent === "Outreach" || agent === "Scheduler") && (
        <section className="stu-panel">
          <h2>
            {agent === "Outreach"
              ? "Prepare outreach"
              : "Schedule an interview"}
          </h2>
          {job ? (
            <>
              <p>
                {agent === "Outreach"
                  ? "Review the referral draft and the recipient before you send it. Tayo never sends it for you without your approval."
                  : "Choose a confirmed time to add a private interview event to your calendar."}
              </p>
              <OutreachDraft
                key={job.id}
                work={work}
                job={job}
                focus={agent === "Scheduler" ? "calendar" : "outreach"}
              />
            </>
          ) : (
            <p>Save a role from Research and select it above.</p>
          )}
          {agent === "Outreach" ? (
            <button
              type="button"
              className="stu-text"
              onClick={() => setAgent("Scheduler")}
            >
              Next: schedule the interview →
            </button>
          ) : (
            <button
              type="button"
              className="stu-text"
              onClick={() => prepare(job?.id ?? "")}
            >
              Next: prepare for the interview →
            </button>
          )}
        </section>
      )}
    </>
  );
}
