"use client";

import { useRef, useState } from "react";

type Evidence = { name: string; url: string; description: string; language: string };

export function GitHubEvidence({ add }: { add: (line: string) => boolean }) {
  const [address, setAddress] = useState("");
  const [repo, setRepo] = useState<Evidence | null>(null);
  const [contribution, setContribution] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const revision = useRef(0);

  async function load() {
    const run = ++revision.current;
    setBusy(true);
    setRepo(null);
    setStatus("Reading public repository metadata…");
    try {
      const match = address.trim().match(/^(?:https:\/\/github\.com\/)?([a-z\d](?:[a-z\d-]{0,38}))\/([a-z\d_.-]{1,100})\/?$/i);
      if (!match || [".", ".."].includes(match[2])) throw new Error("Enter github.com/owner/repository or owner/repository.");
      const response = await fetch("https://api.github.com/repos/" + match[1] + "/" + match[2], {
        headers: { Accept: "application/vnd.github+json" }, cache: "no-store", signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw new Error(response.status === 403 || response.status === 429 ? "GitHub temporarily limited requests. Try later." : "Could not read this public repository.");
      const item = await response.json();
      if (run !== revision.current) return;
      if (typeof item.full_name !== "string" || item.private) throw new Error("Choose a public repository.");
      setRepo({ name: item.full_name, url: "https://github.com/" + item.full_name, description: String(item.description || ""), language: String(item.language || "") });
      setStatus("Source loaded. Describe the part you personally contributed.");
    } catch (error) {
      if (run === revision.current) setStatus(error instanceof Error ? error.message : "Repository unavailable.");
    } finally {
      if (run === revision.current) setBusy(false);
    }
  }

  function confirm() {
    if (!repo || !contribution.trim()) return;
    const accepted = add(contribution.trim() + "\nProject source: " + repo.url);
    if (accepted) {
      setStatus("Evidence added. Review the text, then build your career map.");
      setContribution("");
    } else setStatus("This source and contribution already exist or the résumé would exceed 60,000 characters.");
  }

  return <fieldset className="stu-github">
    <legend>GitHub project evidence</legend>
    <label>Public repository<input value={address} placeholder="owner/repository" maxLength={170} onChange={e => {
      revision.current++; setBusy(false); setRepo(null); setStatus(""); setContribution(""); setAddress(e.target.value);
    }} /></label>
    <button type="button" className="stu-outline" disabled={busy || !address.trim()} onClick={load}>Read from GitHub</button>
    {repo && <><p><a href={repo.url} rel="noreferrer" target="_blank">{repo.name} ↗</a>{repo.language && " · " + repo.language}</p>
      {repo.description && <p>{repo.description}</p>}
      <label>Your contribution<textarea value={contribution} rows={2} maxLength={1000} onChange={e => setContribution(e.target.value)} /></label>
      <button type="button" className="stu-outline" disabled={!contribution.trim()} onClick={confirm}>Add to résumé source</button></>}
    <span role="status">{status}</span>
  </fieldset>;
}
