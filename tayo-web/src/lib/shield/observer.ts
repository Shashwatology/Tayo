import { createHmac, timingSafeEqual } from "node:crypto";

// Recall delivers lifecycle events with Standard Webhooks (Svix) headers.
export function validDelivery(
  secret: string,
  headers: Headers,
  raw: string,
  now = Date.now(),
) {
  const id = headers.get("webhook-id") ?? headers.get("svix-id");
  const time =
    headers.get("webhook-timestamp") ?? headers.get("svix-timestamp");
  const signatures =
    headers.get("webhook-signature") ?? headers.get("svix-signature");
  if (
    !secret.startsWith("whsec_") ||
    !id ||
    !time ||
    !/^\d{10}$/.test(time) ||
    !signatures ||
    Math.abs(now / 1000 - Number(time)) > 300
  )
    return false;
  const expected = createHmac("sha256", Buffer.from(secret.slice(6), "base64"))
    .update([id, time, raw].join("."))
    .digest();
  return signatures.split(" ").some((signature) => {
    const [version, value] = signature.split(",");
    if (version !== "v1" || !value) return false;
    const received = Buffer.from(value, "base64");
    return (
      received.length === expected.length && timingSafeEqual(received, expected)
    );
  });
}
export const observationLabels: Record<string, string> = {
  "bot.joining_call": "Meeting observer connecting",
  "bot.in_waiting_room": "Meeting observer in waiting room",
  "bot.in_call_not_recording": "Meeting observer present; recording off",
  "bot.call_ended": "Meeting ended",
  "bot.done": "Meeting observer finished",
  "bot.fatal": "Meeting observer could not complete its session",
};
export function attemptTag(secret: string, room: string, nonce: string) {
  return createHmac("sha256", secret)
    .update("tayo-observer-v1/" + room + "/" + nonce)
    .digest("hex");
}
export function validAttempt(
  secret: string,
  room: string,
  nonce: string,
  tag: unknown,
) {
  if (typeof tag !== "string" || !/^[a-f0-9]{64}$/.test(tag)) return false;
  return timingSafeEqual(
    Buffer.from(attemptTag(secret, room, nonce), "hex"),
    Buffer.from(tag, "hex"),
  );
}
export function observerDisposition(active: boolean, event: string) {
  if (active) return "record";
  return ["bot.done", "bot.fatal", "bot.call_ended"].includes(event)
    ? "ignore"
    : "disconnect";
}
export function observerConfiguration() {
  const key = process.env.RECALL_API_KEY;
  const region = process.env.RECALL_REGION;
  if (
    !key ||
    !region ||
    !["us-east-1", "us-west-2", "eu-central-1", "ap-northeast-1"].includes(
      region,
    ) ||
    !process.env.RECALL_WEBHOOK_SECRET
  )
    return null;
  return { key, base: "https://" + region + ".recall.ai/api/v1/bot/" };
}
export async function leaveMeeting(botId: string) {
  const config = observerConfiguration();
  if (!config || !/^[0-9a-f-]{36}$/i.test(botId)) return;
  const response = await fetch(config.base + botId + "/leave_call/", {
    method: "POST",
    headers: { Authorization: "Token " + config.key },
    signal: AbortSignal.timeout(9000),
  });
  if (!response.ok && ![400, 404, 410].includes(response.status))
    throw new Error("Meeting observer disconnect is pending.");
}
