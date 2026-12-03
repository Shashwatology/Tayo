import { validAddress } from "./settings.ts";

const minute = 60_000;
const day = 24 * 60 * minute;
export const outreachId = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i;
export const scheduleRetentionMs = 30 * day;
export const scheduleMaxDelayMs = day;
export const scheduleLeaseMs = 5 * minute;
export const scheduleSpacingMs = minute;
export const outreachDailyLimit = 5;

export type ScheduledStatus = "queued" | "sending" | "sent" | "canceled" | "skipped" | "unknown";

export type ScheduledDraft = {
  id: string;
  jobId?: string;
  to: string;
  subject: string;
  body: string;
  sendAt: number;
};

export function readScheduledDraft(value: unknown): ScheduledDraft | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const { id, jobId, to, subject, body, sendAt } = value as Record<string, unknown>;
  if (typeof id !== "string" || !outreachId.test(id) ||
      (jobId !== undefined && (typeof jobId !== "string" || !jobId || jobId.length > 200)) ||
      typeof to !== "string" || !validAddress(to.trim()) ||
      typeof subject !== "string" || !subject.trim() || subject.length > 160 || /[\r\n\0]/.test(subject) ||
      typeof body !== "string" || !body.trim() || body.length > 15_000 || body.includes("\0") ||
      typeof sendAt !== "string") return null;
  const when = Date.parse(sendAt);
  if (!Number.isFinite(when) || new Date(when).toISOString() !== sendAt) return null;
  return {
    id: id.toLowerCase(),
    ...(jobId === undefined ? {} : { jobId }),
    to: to.trim(),
    subject,
    body,
    sendAt: when,
  };
}

export function scheduleTimeAllowed(sendAt: number, now: number) {
  return sendAt >= now + 2 * minute && sendAt <= now + 30 * day;
}

export function outreachUserAllowed(uid: string, env = process.env) {
  return !!uid && (env.TAYO_OUTREACH_ALLOWED_UIDS ?? "").split(",").some((value) => value.trim() === uid);
}
