"use client";

import { useState } from "react";
import { friendlyAccountError, useTayoAccount } from "@/lib/account/client";
import { addInterview, findUpdates, sendApprovedMail, type MailStage, type MailSuggestion } from "@/lib/account/google";
import styles from "./account.module.css";

type Props = { company: string; role: string; recipient?: string; draft?: string; focus?: "calendar" | "outreach"; onStatus?: (stage: MailStage) => void };

export function GoogleActions(props: Props) {
  const {user, loading} = useTayoAccount();
  return <details className={styles.panel} open={props.focus ? true : undefined}>
    <summary>{props.focus === "calendar" ? "Google Calendar" : props.focus === "outreach" ? "Gmail" : "Gmail & Google Calendar"}</summary>
    {user ? <Actions key={[user.uid,props.company,props.role,props.recipient,props.draft].join("|")} {...props} />
      : <p>{loading ? "Checking your account…" : "Open Account & data in Studio to sign in and carry this workspace with you."}</p>}
  </details>;
}

function Actions({company, role, recipient, draft, focus, onStatus}: Props) {
  const [to, setTo] = useState(recipient || "");
  const [subject, setSubject] = useState(`${role} at ${company}`);
  const [body, setBody] = useState(draft || "");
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
    <p>Google will ask for the permission needed for each action.</p>
    <fieldset disabled={busy} hidden={!!focus}>
      <legend>Application updates</legend>
      <p>Check the latest 12 inbox matches for {company} from the past 90 days. Review the subject and sender before updating this application.</p>
      <button type="button" onClick={() => act(async () => {
        setUpdates([]);
        const result = await findUpdates(company); setUpdates(result);
        return result.length ? "Review the suggested changes below." : "No matching status updates found.";
      })}>Check Gmail</button>
      {updates.map(item => <div className={styles.mailItem} key={item.id}><strong>{item.subject}</strong><small>{item.sender}</small>
        {onStatus && <button type="button" onClick={() => { onStatus(item.stage); setMessage("Application updated to " + item.stage + "."); }}>Mark {item.stage}</button>}</div>)}
    </fieldset>
    <fieldset disabled={busy} hidden={focus === "calendar"}><legend>Recruiter email</legend>
      <label>Recipient<input type="email" value={to} onChange={e => setTo(e.target.value)} /></label>
      <label>Subject<input value={subject} maxLength={160} onChange={e => setSubject(e.target.value)} /></label>
      <label>Message<textarea rows={4} maxLength={15000} value={body} onChange={e => setBody(e.target.value)} /></label>
      <button type="button" disabled={!to || !subject || !body} onClick={() => act(async () => {
        await sendApprovedMail(to.trim(), subject, body); setBody(""); return "Message sent from your Gmail account.";
      })}>Approve and send email</button>
    </fieldset>
    <fieldset disabled={busy} hidden={focus === "outreach"}><legend>Interview calendar</legend>
      <label>Start time on this device<input type="datetime-local" value={date} onChange={e => setDate(e.target.value)} /></label>
      <p>Add a private, one-hour interview to your primary calendar. The event has no guests.</p>
      <button type="button" disabled={!date} onClick={() => act(async () => {
        await addInterview(company, role, date); setDate(""); return "Interview added to your calendar.";
      })}>Add to Google Calendar</button>
    </fieldset>
    <p role="status">{message}</p>
  </div>;
}
