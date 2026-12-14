import { useEffect, useRef, useState } from "react";
import type { User } from "firebase/auth";
import { friendlyAccountError } from "@/lib/account/client";
import { sendApprovedMail } from "@/lib/account/google";
import { readScheduledDraft, scheduleTimeAllowed, type ScheduledStatus } from "@/lib/mail/scheduled-message";
import styles from "./account.module.css";

const endpoint = "/api/studio/outreach/scheduled";

const statusLabels: Record<ScheduledStatus, string> = {
  queued: "Queued",
  sending: "Sending",
  sent: "Sent",
  canceled: "Canceled",
  skipped: "Not sent",
  unknown: "Delivery unconfirmed",
};

type ScheduledMessage = {
  id: string;
  to: string;
  subject: string;
  sendAt: string;
  status: ScheduledStatus;
};

type Outbox = { enabled: boolean; messages: ScheduledMessage[] };
type Review = Pick<ScheduledMessage, "id" | "to" | "subject" | "sendAt"> & { body: string };

function localTime(iso: string) {
  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(iso));
}

async function outboxRequest<T>(user: User, path = "", options: RequestInit = {}) {
  const headers = new Headers(options.headers);
  headers.set("Authorization", `Bearer ${await user.getIdToken()}`);
  if (options.body) headers.set("Content-Type", "application/json");
  const signal = AbortSignal.timeout(20_000);
  const response = await fetch(endpoint + path, {
    ...options,
    headers,
    cache: "no-store",
    signal: options.signal ? AbortSignal.any([signal, options.signal]) : signal,
  }).catch(() => {
    throw new Error("The connection was interrupted. Try again.");
  });
  if (!response.ok) {
    const body: { error?: unknown } | null = await response.json().catch(() => null);
    throw new Error(typeof body?.error === "string" ? body.error : "The scheduled mail service is temporarily unavailable.");
  }
  return response.json() as Promise<T>;
}

export function RecruiterMail({ user, company, role, recipient, draft }: {
  user: User;
  company: string;
  role: string;
  recipient?: string;
  draft?: string;
}) {
  const [to, setTo] = useState(recipient || "");
  const [subject, setSubject] = useState(`${role} at ${company}`);
  const [body, setBody] = useState(draft || "");
  const [when, setWhen] = useState("");
  const [review, setReview] = useState<Review | null>(null);
  const [outbox, setOutbox] = useState<Outbox | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const [message, setMessage] = useState("");
  const hasDraft = Boolean(to.trim() && subject.trim() && body.trim());

  useEffect(() => {
    const request = new AbortController();
    async function load() {
      try {
        const result = await outboxRequest<Outbox>(user, "", { signal: request.signal });
        if (!request.signal.aborted) setOutbox(result);
      } catch (error) {
        if (!request.signal.aborted) setMessage(friendlyAccountError(error));
      } finally {
        if (!request.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => request.abort();
  }, [user]);

  async function act(task: () => Promise<string>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setMessage("");
    try {
      setMessage(await task());
    } catch (error) {
      setMessage(friendlyAccountError(error));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  function prepareReview() {
    const sendAt = new Date(when);
    if (!scheduleTimeAllowed(sendAt.getTime(), Date.now())) {
      setMessage("Choose a send time from 2 minutes to 30 days from now.");
      return;
    }
    const proposed = { id: crypto.randomUUID(), to: to.trim(), subject, body, sendAt: sendAt.toISOString() };
    if (!readScheduledDraft(proposed)) {
      setMessage("Enter one email address, a subject and a message.");
      return;
    }
    setMessage("");
    setReview(proposed);
  }

  async function schedule(approved: Review) {
    const { message: saved } = await outboxRequest<{ message: ScheduledMessage }>(user, "", {
      method: "POST",
      body: JSON.stringify(approved),
    });
    setOutbox(current => current && ({
      ...current,
      messages: [saved, ...current.messages.filter(item => item.id !== saved.id)].sort((a, b) => a.sendAt.localeCompare(b.sendAt)),
    }));
    setReview(null);
    setWhen("");
    setBody("");
    return saved.status === "queued" ? "Message scheduled." : `Scheduled message status is ${statusLabels[saved.status].toLowerCase()}.`;
  }

  async function cancel(id: string) {
    const { message: saved } = await outboxRequest<{ message: ScheduledMessage }>(user, `/${encodeURIComponent(id)}`, { method: "DELETE" });
    setOutbox(current => current && ({
      ...current,
      messages: current.messages.map(item => item.id === saved.id ? saved : item),
    }));
    return "Scheduled message canceled.";
  }

  return <>
    <fieldset disabled={busy}>
      <legend>Recruiter email</legend>
      <label>Recipient<input type="email" value={to} readOnly={!!review} onChange={e => setTo(e.target.value)} /></label>
      <label>Subject<input value={subject} maxLength={160} readOnly={!!review} onChange={e => setSubject(e.target.value)} /></label>
      <label>Message<textarea rows={4} maxLength={15000} value={body} readOnly={!!review} onChange={e => setBody(e.target.value)} /></label>
      <button type="button" disabled={!hasDraft || !!review} onClick={() => void act(async () => {
        await sendApprovedMail(to.trim(), subject, body);
        setBody("");
        return "Message sent from your Gmail account.";
      })}>Approve and send now from Gmail</button>
    </fieldset>
    <fieldset disabled={busy}>
      <legend>Schedule recruiter email</legend>
      {(outbox?.enabled || review) && <>
        <p>Tayo sends the approved message from its mail account at or after the chosen time. Replies go to {user.email || "your verified email address"}.</p>
        <label>Send time on this device<input type="datetime-local" value={when} readOnly={!!review} onChange={e => setWhen(e.target.value)} /></label>
        {review && <p>Review the recipient, subject and message above. Send at or after <time dateTime={review.sendAt}>{localTime(review.sendAt)}</time>.</p>}
        <div className={styles.actions}>
          <button type="button" disabled={!outbox?.enabled || !hasDraft || !when}
            onClick={() => review ? void act(() => schedule(review)) : prepareReview()}>
            {review ? "Approve and schedule email" : "Review scheduled email"}
          </button>
          {review && <button type="button" onClick={() => { setReview(null); setMessage(""); }}>Edit message or send time</button>}
        </div>
      </>}
      {!outbox?.enabled && <p>{loading ? "Checking scheduled mail…" : "Scheduled sending is currently unavailable."}</p>}
      <button type="button" disabled={loading} onClick={() => void act(async () => {
        setOutbox(await outboxRequest<Outbox>(user));
        return "Scheduled messages updated.";
      })}>Refresh scheduled messages</button>
      {!!outbox?.messages.length && <ul aria-label="Recent scheduled messages">
        {outbox.messages.map(item => <li key={item.id} className={styles.mailItem}>
          <strong>{item.subject}</strong>
          <small>{item.to} · <time dateTime={item.sendAt}>{localTime(item.sendAt)}</time> · {statusLabels[item.status]}</small>
          {item.status === "queued" && <button type="button" aria-label={`Cancel scheduled message to ${item.to}`}
            onClick={() => void act(() => cancel(item.id))}>Cancel scheduled message</button>}
        </li>)}
      </ul>}
    </fieldset>
    <p role="status" className={styles.status}>{message}</p>
  </>;
}
