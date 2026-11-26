import { randomUUID } from "node:crypto";
import {
  accountFailure,
  AccountError,
  adminStore,
  requireAccount,
} from "@/lib/account/server";
import {
  attemptTag,
  leaveMeeting,
  observerConfiguration,
} from "@/lib/shield/observer";
import { reply } from "@/lib/shield/server";
import type { Room } from "@/lib/shield/model";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await requireAccount(request);
    const { id } = await context.params;
    if (auth.shieldHost !== true || !/^[a-zA-Z0-9]{20}$/.test(id))
      throw new AccountError(403, "Pilot host access required.");
    const config = observerConfiguration();
    if (!config)
      throw new AccountError(
        503,
        "Meeting observer integration is awaiting activation.",
      );
    const db = await adminStore();
    const ref = db.collection("shieldRooms").doc(id);
    const nonce = randomUUID();
    const meeting = await db.runTransaction(async (tx) => {
      const data = (await tx.get(ref)).data();
      if (!data || data.host !== auth.uid)
        throw new AccountError(404, "Room unavailable.");
      const room = data.room as Room;
      if (
        !room.consent ||
        room.stage !== "live" ||
        Date.now() >= room.expires ||
        !data.meeting
      )
        throw new AccountError(
          409,
          "Start a consented session with a meeting link first.",
        );
      if (data.observerAttempt)
        throw new AccountError(
          409,
          "An observer has already been requested. Check the session timeline.",
        );
      tx.update(ref, { observerAttempt: nonce });
      return data.meeting as string;
    });
    const response = await fetch(config.base, {
      method: "POST",
      headers: {
        Authorization: "Token " + config.key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        meeting_url: meeting,
        bot_name: "Tayo · Session observer",
        recording_config: null,
        automatic_leave: {
          in_call_not_recording_timeout: 3600,
          waiting_room_timeout: 180,
        },
        metadata: {
          tayoRoom: id,
          tayoAttempt: nonce,
          tayoTag: attemptTag(process.env.RECALL_WEBHOOK_SECRET!, id, nonce),
        },
      }),
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) {
      if (response.status >= 400 && response.status < 500)
        await db.runTransaction(async (tx) => {
          const r = (await tx.get(ref)).data();
          if (r?.observerAttempt === nonce)
            tx.update(ref, { observerAttempt: null });
        });
      throw new AccountError(
        502,
        "Meeting provider could not confirm the request. Check the provider dashboard before retrying.",
      );
    }
    const data = await response.json();
    const botId = String(data.id);
    if (!/^[a-f0-9-]{36}$/i.test(botId))
      throw new AccountError(
        502,
        "Meeting provider returned an unrecognized observer ID.",
      );
    const active = await db.runTransaction(async (tx) => {
      const r = (await tx.get(ref)).data();
      if (r?.observerAttempt !== nonce || r?.room.stage !== "live")
        return false;
      tx.update(ref, { observerId: botId });
      return true;
    });
    if (!active) await leaveMeeting(botId);
    return reply({ requested: active });
  } catch (error) {
    return accountFailure(error);
  }
}
