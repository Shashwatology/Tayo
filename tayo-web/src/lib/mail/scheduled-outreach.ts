import "server-only";
import { createHash } from "node:crypto";
import { FieldValue, Timestamp, type DocumentData } from "firebase-admin/firestore";
import { AccountError, adminAuth, adminStore, requireAccount } from "@/lib/account/server";
import { personFrom } from "./journey";
import { mailConfigured, post } from "./post";
import {
  outreachDailyLimit, outreachUserAllowed, scheduleLeaseMs, scheduleMaxDelayMs, scheduleRetentionMs,
  scheduleSpacingMs, scheduleTimeAllowed, type ScheduledDraft, type ScheduledStatus,
} from "./scheduled-message";

const messages = "scheduledOutreach";
const clock = () => Date.now();
const headers = { "Cache-Control": "no-store" };
export const outreachResponse = (data: unknown, status = 200) => Response.json(data, { status, headers });
const ready = () => (process.env.CRON_SECRET?.trim().length ?? 0) >= 16 && mailConfigured();
export const outreachEnabled = (uid: string) => ready() && outreachUserAllowed(uid);

export async function outreachAccount(request: Request) {
  const person = personFrom(await requireAccount(request));
  if (!person) throw new AccountError(403, "Verify your email address before scheduling outreach.");
  return person;
}

const account = (store: Awaited<ReturnType<typeof adminStore>>, uid: string) =>
  store.collection("outreachAccounts").doc(uid);

function summary(id: string, data: DocumentData) {
  return {
    id,
    jobId: data.jobId as string | undefined,
    to: data.to as string,
    subject: data.subject as string,
    sendAt: new Date(data.sendAt).toISOString(),
    status: data.status as ScheduledStatus,
  };
}

export async function listOutreach(uid: string) {
  const store = await adminStore();
  const queue = account(store, uid).collection(messages);
  const [active, recent] = await Promise.all([
    queue.where("status", "in", ["queued", "sending"]).get(),
    queue.orderBy("createdAt", "desc").limit(25).get(),
  ]);
  const rows = new Map([...active.docs, ...recent.docs].map(doc => [doc.id, summary(doc.id, doc.data())]));
  return Array.from(rows.values()).sort((a, b) => a.sendAt.localeCompare(b.sendAt));
}

export async function scheduleOutreach(uid: string, replyTo: string, draft: ScheduledDraft) {
  if (!outreachEnabled(uid)) throw new AccountError(403, "Scheduled outreach is unavailable for this account.");
  const store = await adminStore();
  const owner = account(store, uid);
  const ref = owner.collection(messages).doc(draft.id);
  const now = clock();
  const day = new Date(now).toISOString().slice(0, 10);
  const fingerprint = createHash("sha256").update(JSON.stringify([replyTo, draft])).digest("hex");
  return store.runTransaction(async tx => {
    const previous = (await tx.get(ref)).data();
    if (previous) {
      if (previous.fingerprint !== fingerprint)
        throw new AccountError(409, "That approval was already used for a different message.");
      return summary(ref.id, previous);
    }
    if (!scheduleTimeAllowed(draft.sendAt, now))
      throw new AccountError(400, "Choose a time between 2 minutes and 30 days from now.");
    const budget = (await tx.get(owner)).data();
    const count = budget?.day === day ? budget.count : 0;
    if (count >= outreachDailyLimit)
      throw new AccountError(429, "You can schedule five outreach messages each UTC day.");
    const record = {
      ...draft,
      replyTo,
      fingerprint,
      status: "queued",
      createdAt: now,
      runAt: draft.sendAt,
      expiresAt: Timestamp.fromMillis(draft.sendAt + scheduleRetentionMs),
    };
    tx.create(ref, record);
    tx.set(owner, { day, count: count + 1 });
    return summary(ref.id, record);
  });
}

function finish(status: "sent" | "unknown" | "skipped" | "canceled") {
  return { status, body: FieldValue.delete(), replyTo: FieldValue.delete(), runAt: FieldValue.delete() };
}

export async function cancelOutreach(uid: string, id: string) {
  const store = await adminStore();
  const ref = account(store, uid).collection(messages).doc(id);
  return store.runTransaction(async tx => {
    const data = (await tx.get(ref)).data();
    if (!data) throw new AccountError(404, "No scheduled message was found.");
    if (data.status !== "queued" && data.status !== "canceled")
      throw new AccountError(409, "Only queued messages can be canceled.");
    if (data.status === "queued") tx.update(ref, finish("canceled"));
    return summary(ref.id, { ...data, status: "canceled" });
  });
}

/** One SMTP attempt across the entire deployment at a time. An interrupted claim never sends again. */
export async function runScheduledOutreach() {
  if (!ready()) return { status: "disabled" };
  const store = await adminStore();
  const lease = store.collection("outreachWorkers").doc("smtp");
  const claim = await store.runTransaction(async tx => {
    const lock = (await tx.get(lease)).data();
    const now = clock();
    if (lock && lock.until > now) return { status: "idle" } as const;
    const group = store.collectionGroup(messages);
    const due = await tx.get(group.where("runAt", "<=", now).orderBy("runAt").limit(20));
    const expired = await tx.get(group.where("expiresAt", "<=", Timestamp.fromMillis(now)).limit(20));
    const deleting = new Set(expired.docs.map(doc => doc.ref.path));
    for (const doc of expired.docs) tx.delete(doc.ref);
    let status: "idle" | "unknown" | "skipped" = "idle";
    for (const doc of due.docs) {
      if (deleting.has(doc.ref.path)) continue;
      const data = doc.data();
      if (data.status === "sending" || data.sendAt + scheduleMaxDelayMs < now) {
        status = data.status === "sending" ? "unknown" : "skipped";
        tx.update(doc.ref, finish(status));
        continue;
      }
      const until = clock() + scheduleLeaseMs;
      tx.update(doc.ref, { status: "sending", runAt: until });
      tx.set(lease, { until });
      return { status: "claimed", ref: doc.ref, data, until } as const;
    }
    return { status } as const;
  });
  if (claim.status !== "claimed") return claim;

  let status: "sent" | "unknown" | "skipped" = "skipped";
  let attempted = false;
  try {
    const uid = claim.ref.parent.parent!.id;
    const { to, replyTo, subject, body } = claim.data;
    if (outreachUserAllowed(uid)) {
      const user = await (await adminAuth()).getUser(uid);
      if (!user.disabled && user.emailVerified && user.email?.toLowerCase() === replyTo.toLowerCase()) {
        attempted = true;
        await post({ to, replyTo, kind: "outreach", letter: { subject, text: body, html: "" } });
        status = "sent";
      }
    }
  } catch {
    // SMTP can fail after accepting the message. Do not repeat an attempt without a fresh approval.
    if (attempted) status = "unknown";
    console.error("Tayo scheduled outreach did not complete.", { status });
  }
  return store.runTransaction(async tx => {
    const current = (await tx.get(claim.ref)).data();
    if (current?.status !== "sending" || current.runAt !== claim.until)
      return { status: current?.status ?? "unknown" };
    const lock = (await tx.get(lease)).data();
    tx.update(claim.ref, finish(status));
    if (lock?.until === claim.until) {
      if (attempted) tx.set(lease, { until: clock() + scheduleSpacingMs });
      else tx.delete(lease);
    }
    return { status };
  });
}
