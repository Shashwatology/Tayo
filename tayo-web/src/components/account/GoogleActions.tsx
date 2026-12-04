"use client";

import { useState } from "react";
import type { User } from "firebase/auth";
import { friendlyAccountError, useTayoAccount } from "@/lib/account/client";
import { addInterview, findUpdates, type MailStage, type MailSuggestion } from "@/lib/account/google";
import styles from "./account.module.css";
import { RecruiterMail } from "./RecruiterMail";

type Props = { company: string; role: string; recipient?: string; draft?: string; focus?: "calendar" | "outreach"; onStatus?: (stage: MailStage) => void };

export function GoogleActions(props: Props) {
  const {user, loading} = useTayoAccount();
  return <details className={styles.panel} open={props.focus ? true : undefined}>
    <summary>{props.focus === "calendar" ? "Google Calendar" : props.focus === "outreach" ? "Recruiter email" : "Email & Google Calendar"}</summary>
    {user ? <Actions key={[user.uid,props.company,props.role,props.recipient,props.draft].join("|")} user={user} {...props} />
      : <p>{loading ? "Checking your account…" : "Open Account & data in Studio to sign in and carry this workspace with you."}</p>}
  </details>;
}

function Actions({user, company, role, recipient, draft, focus, onStatus}: Props & { user: User }) {
  const [date, setDate] = useState("");
  const [updates, setUpdates] = useState<MailSuggestion[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function act(task: () => Promise<string>) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try { setMessage(await task()); } catch (error) { setMessage(friendlyAccountError(error)); }
    finally { setBusy(false); }
  }
  return <div className={styles.stack}>
    <p>Google asks for permission when you use Gmail or Google Calendar.</p>
    {!focus && <fieldset disabled={busy}>
      <legend>Application updates</legend>
      <p>Check the latest 12 inbox matches for {company} from the past 90 days. Review the subject and sender before updating this application.</p>
      <button type="button" onClick={() => act(async () => {
        setUpdates([]);
        const result = await findUpdates(company); setUpdates(result);
        return result.length ? "Review the suggested changes below." : "No matching status updates found.";
      })}>Check Gmail</button>
      {updates.map(item => <div className={styles.mailItem} key={item.id}><strong>{item.subject}</strong><small>{item.sender}</small>
        {onStatus && <button type="button" onClick={() => { onStatus(item.stage); setMessage("Application updated to " + item.stage + "."); }}>Mark {item.stage}</button>}</div>)}
    </fieldset>}
    {focus !== "calendar" && <RecruiterMail user={user} company={company} role={role} recipient={recipient} draft={draft} />}
    {focus !== "outreach" && <fieldset disabled={busy}><legend>Interview calendar</legend>
      <label>Start time on this device<input type="datetime-local" value={date} onChange={e => setDate(e.target.value)} /></label>
      <p>Add a private, one-hour interview to your primary calendar. The event has no guests.</p>
      <button type="button" disabled={!date} onClick={() => act(async () => {
        await addInterview(company, role, date); setDate(""); return "Interview added to your calendar.";
      })}>Add to Google Calendar</button>
    </fieldset>}
    <p role="status" className={styles.status}>{message}</p>
  </div>;
}
