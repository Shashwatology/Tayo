"use client";

import { useRef, useState } from "react";
import {
  checkEvidence,
  checkSummary,
  evidenceBlock,
  evidenceLine,
  readLogin,
  readRepository,
  type Check,
} from "@/lib/studio/github";

/**
 * Attaches a GitHub repository to the résumé as evidence. Before anything is saved, GitHub is asked
 * whether the account the person names has commits in it, and the saved line says what GitHub showed.
 * What could not be confirmed is saved as the person's own statement, and saving is never refused.
 * `login` offers an account name, such as the one a résumé links to, until the person types their own.
 */
export function GitHubEvidence({ add, login: offered = "" }: { add: (line: string) => boolean; login?: string }) {
  const [address, setAddress] = useState("");
  const [typed, setTyped] = useState<string | null>(null);
  const login = typed ?? offered;
  const [check, setCheck] = useState<Check | null>(null);
  const [contribution, setContribution] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const running = useRef<AbortController | null>(null);

  // A check answers for the repository and the account as they were typed: change either and it is dropped.
  function forget() {
    running.current?.abort();
    running.current = null;
    setBusy(false);
    setCheck(null);
    setStatus("");
  }

  async function run() {
    const repository = readRepository(address);
    if (!repository) {
      setStatus("Enter github.com/owner/repository or owner/repository.");
      return;
    }
    const account = readLogin(login);
    if (account === null) {
      setStatus("Enter a GitHub username, for example octocat, or leave it empty.");
      return;
    }
    running.current?.abort();
    const controller = new AbortController();
    running.current = controller;
    setBusy(true);
    setCheck(null);
    setStatus(account ? "Asking GitHub about this repository and the commits by @" + account + "…" : "Asking GitHub about this repository…");
    try {
      const result = await checkEvidence(repository, account, { signal: controller.signal });
      if (controller.signal.aborted) return;
      setCheck(result);
      setStatus("");
    } catch {
      // The boxes changed while GitHub was being asked, so this answer is no longer wanted.
    } finally {
      if (running.current === controller) {
        running.current = null;
        setBusy(false);
      }
    }
  }

  function confirm() {
    if (!check || !contribution.trim()) return;
    const accepted = add(evidenceBlock(contribution, check));
    if (accepted) {
      setStatus("Evidence added. Review the text, then build your career map.");
      setContribution("");
    } else setStatus("This source and contribution already exist or the résumé would exceed 60,000 characters.");
  }

  return <fieldset className="stu-github">
    <legend>GitHub project evidence</legend>
    <div className="stu-pair">
      <label>Public repository<input value={address} placeholder="owner/repository" maxLength={300} onChange={e => {
        forget(); setContribution(""); setAddress(e.target.value);
      }} /></label>
      <label>Your GitHub username<input value={login} placeholder="e.g. octocat" maxLength={40} autoComplete="off" autoCapitalize="none" spellCheck={false} onChange={e => {
        forget(); setTyped(e.target.value);
      }} /></label>
    </div>
    <small>Tayo asks GitHub whether this account has commits in the repository, and saves what GitHub shows with your contribution. Without a username nothing can be checked, and your contribution is saved as your own statement. Your browser asks GitHub’s public API directly: the request does not pass through Tayo’s server.</small>
    <button type="button" className="stu-outline" disabled={busy || !address.trim()} onClick={run}>{busy ? "Checking…" : "Check on GitHub"}</button>
    {check && <>{check.about && <p><a href={check.about.url} rel="noreferrer" target="_blank">{check.about.name} ↗</a>{check.about.language && " · " + check.about.language}</p>}
      {check.about?.description && <p>{check.about.description}</p>}
      <p className="stu-checked" data-found={check.outcome.kind === "commits"} aria-live="polite">{checkSummary(check)}</p>
      <label>Your contribution<textarea value={contribution} rows={2} maxLength={1000} onChange={e => setContribution(e.target.value)} /></label>
      <small>Saved under your words: “{evidenceLine(check)}”</small>
      <button type="button" className="stu-outline" disabled={!contribution.trim()} onClick={confirm}>Add to résumé source</button></>}
    <span role="status">{status}</span>
  </fieldset>;
}
