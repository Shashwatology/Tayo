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
import {
  findSkills,
  letter,
  rankedEvidence,
  type Application,
  type Workspace,
} from "@/lib/studio/model";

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
  const matched = job
    ? rankedEvidence(work.source, job.role + " " + job.description)
    : [];
  const [name, setName] = useState(work.name);
  const [headline, setHeadline] = useState(work.target || job?.role || "");
  const [contact, setContact] = useState("");
  const [education, setEducation] = useState("");
  const [experience, setExperience] = useState(
    matched.join("\n") || work.source,
  );
  const [skills, setSkills] = useState(findSkills(work.source).join(" · "));
  const [message, setMessage] = useState("");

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
        Review the source lines selected for this role. Add contact and
        education details before saving a PDF.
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
        Projects and experience
        <textarea
          value={experience}
          rows={7}
          maxLength={60000}
          onChange={(e) => setExperience(e.target.value)}
        />
      </label>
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

export function AgentDesk({
  work,
  open,
}: {
  work: Workspace;
  open: (tab: "map" | "jobs") => void;
}) {
  const [agent, setAgent] = useState<Role>("Research");
  const [target, setTarget] = useState(work.applications[0]?.id || "");
  const job = work.applications.find((row) => row.id === target);
  const [designerRevision, setDesignerRevision] = useState(0);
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
        <label>
          Saved opportunity
          <select
            value={target}
            onChange={(e) => {
              setTarget(e.target.value);
              setDesignerRevision((v) => v + 1);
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
      </section>
      <div hidden={agent !== "Résumé Design"}>
        <ResumeDesigner key={designerRevision} work={work} job={job} />
      </div>
      {agent === "Research" && (
        <section className="stu-panel">
          <h2>Research opportunities</h2>
          <p>
            Read live employer boards or current marketplace projects. Each
            result includes its source.
          </p>
          <button className="stu-btn" onClick={() => open("jobs")}>
            Search published roles
          </button>
        </section>
      )}
      {agent === "Evidence Check" && (
        <section className="stu-panel">
          <h2>Check the source</h2>
          <p>
            Read a public GitHub repository, confirm your own contribution and
            attach the source to your career map.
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
                  ? "Review the referral draft and recipient before sending from Gmail."
                  : "Choose a confirmed time to add a private interview event to your calendar."}
              </p>
              <GoogleActions
                company={job.company}
                role={job.role}
                recipient={job.recipient}
                draft={letter(work, job, "referral")}
                focus={agent === "Scheduler" ? "calendar" : "outreach"}
              />
            </>
          ) : (
            <p>Save a role from Research and select it above.</p>
          )}
        </section>
      )}
    </>
  );
}
