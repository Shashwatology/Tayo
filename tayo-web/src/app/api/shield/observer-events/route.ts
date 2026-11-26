import { adminStore, accountFailure } from "@/lib/account/server";
import {
  leaveMeeting,
  observationLabels,
  observerDisposition,
  validAttempt,
  validDelivery,
} from "@/lib/shield/observer";
import { reply } from "@/lib/shield/server";
import type { Room } from "@/lib/shield/model";

export async function POST(request: Request) {
  const key = process.env.RECALL_WEBHOOK_SECRET;
  if (!key)
    return reply({ error: "Meeting integration is awaiting activation." }, 503);
  if (Number(request.headers.get("content-length") || 0) > 16384)
    return reply({ error: "Request too large." }, 413);
  const reader = request.body?.getReader();
  if (!reader) return reply({ error: "Missing body." }, 400);
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 16384) {
      await reader.cancel();
      return reply({ error: "Request too large." }, 413);
    }
    chunks.push(value);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!validDelivery(key, request.headers, raw))
    return reply({ error: "Invalid signature." }, 401);
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return reply({ error: "Invalid JSON." }, 400);
  }
  const bot = data?.data?.bot;
  const label = Object.hasOwn(observationLabels, data?.event)
    ? observationLabels[data.event]
    : undefined;
  const id = bot?.metadata?.tayoRoom,
    nonce = bot?.metadata?.tayoAttempt;
  const at = Date.parse(data?.data?.data?.updated_at);
  if (
    !label ||
    typeof id !== "string" ||
    !/^[a-zA-Z0-9]{20}$/.test(id) ||
    typeof nonce !== "string" ||
    typeof bot.id !== "string" ||
    !/^[a-f0-9-]{36}$/i.test(bot.id) ||
    !Number.isFinite(at) ||
    !validAttempt(key, id, nonce, bot.metadata.tayoTag)
  )
    return reply({ received: true });
  try {
    const db = await adminStore();
    const ref = db.collection("shieldRooms").doc(id);
    const disposition = await db.runTransaction(async (tx) => {
      const stored = (await tx.get(ref)).data();
      const room = stored?.room as Room | undefined;
      const active =
        !!room &&
        room.stage === "live" &&
        room.expires > Date.now() &&
        stored?.observerAttempt === nonce &&
        (!stored.observerId || stored.observerId === bot.id);
      const outcome = observerDisposition(active, data.event);
      if (outcome !== "record" || !room) return outcome;
      if (!stored?.observerId) tx.update(ref, { observerId: bot.id });
      const event = { at: new Date(at).toISOString(), text: label };
      if (
        room.log.length < 195 &&
        !room.log.some((e) => e.at === event.at && e.text === label)
      )
        tx.update(ref, {
          "room.log": [...room.log, event].sort((a, b) =>
            a.at.localeCompare(b.at),
          ),
        });
      return outcome;
    });
    if (disposition === "disconnect") await leaveMeeting(bot.id);
    return reply({ received: true });
  } catch (error) {
    return accountFailure(error);
  }
}
