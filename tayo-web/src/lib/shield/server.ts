import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { AccountError, adminStore, requireAccount } from "@/lib/account/server";
import {
  newRoom,
  transition,
  type Action,
  type Actor,
  type Room,
} from "./model";
import { leaveMeeting, observerConfiguration } from "./observer";

type Entry = {
  host: string;
  digest: string;
  room: Room;
  expiresAt: Date | import("firebase-admin/firestore").Timestamp;
  meeting: string;
  observerId?: string;
  observerAttempt?: string;
};
export const reply = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
const digest = (key: string) => createHash("sha256").update(key).digest();
export async function input(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) throw new AccountError(400, "A request body is required.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 8192) {
      await reader.cancel();
      throw new AccountError(413, "This request is too large.");
    }
    chunks.push(value);
  }
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
      throw new Error();
    return parsed;
  } catch {
    throw new AccountError(400, "Send a valid JSON object.");
  }
}
function validatedMeeting(value: unknown) {
  if (!value) return "";
  try {
    const u = new URL(String(value));
    const approved =
      u.hostname === "meet.google.com" ||
      u.hostname === "teams.microsoft.com" ||
      u.hostname === "teams.live.com" ||
      u.hostname === "zoom.us" ||
      u.hostname.endsWith(".zoom.us");
    if (
      u.protocol === "https:" &&
      !u.username &&
      !u.password &&
      !u.port &&
      approved &&
      u.pathname.length > 1 &&
      u.href.length < 1600
    )
      return u.href;
  } catch {
    /* Return the same validation error for all malformed meeting links. */
  }
  throw new AccountError(
    400,
    "Use a Google Meet, Microsoft Teams or Zoom meeting link.",
  );
}
export async function createSession(request: Request) {
  const host = await requireAccount(request);
  if (host.shieldHost !== true)
    throw new AccountError(403, "A Shield pilot host account is required.");
  const body = await input(request);
  if (
    typeof body.role !== "string" ||
    !body.role.trim() ||
    !["browser", "desktop"].includes(body.mode)
  )
    throw new AccountError(400, "Enter a role and choose a preflight mode.");
  const meeting = validatedMeeting(body.meeting);
  const room = newRoom(body.role, body.mode);
  const token = randomBytes(32).toString("hex");
  const db = await adminStore();
  const doc = db.collection("shieldRooms").doc();
  await doc.create({
    host: host.uid,
    digest: digest(token).toString("hex"),
    room,
    meeting,
    expiresAt: new Date(room.expires),
  } satisfies Entry);
  return reply({ id: doc.id, token, room, meeting }, 201);
}
export async function serveSession(
  request: Request,
  id: string,
  operation: "read" | "change" | "delete",
) {
  if (!/^[a-zA-Z0-9]{20}$/.test(id))
    throw new AccountError(404, "Session unavailable.");
  const key = request.headers.get("x-tayo-invite");
  if (key !== null && !/^[a-f0-9]{64}$/.test(key))
    throw new AccountError(404, "Session unavailable.");
  const host = key ? null : await requireAccount(request);
  const action =
    operation === "change" ? ((await input(request)) as Action) : null;
  const db = await adminStore();
  const doc = db.collection("shieldRooms").doc(id);
  const result = await db.runTransaction(async (tx) => {
    const entry = (await tx.get(doc)).data() as Entry | undefined;
    if (!entry || Date.now() >= entry.room.expires)
      throw new AccountError(404, "Session unavailable or expired.");
    const candidate =
      key && timingSafeEqual(digest(key), Buffer.from(entry.digest, "hex"));
    if (!candidate && entry.host !== host?.uid)
      throw new AccountError(404, "Session unavailable.");
    const actor: Actor = candidate ? "candidate" : "host";
    if (operation === "delete") {
      tx.delete(doc);
      return { data: { deleted: true }, leave: entry.observerId };
    }
    let room = entry.room;
    if (action) {
      try {
        room = transition(room, actor, action);
      } catch (error) {
        throw new AccountError(
          409,
          error instanceof Error
            ? error.message
            : "Session action unavailable.",
        );
      }
      tx.update(doc, { room });
    }
    const meeting =
      actor === "host" || room.stage === "live" ? entry.meeting : "";
    return {
      data: {
        room,
        actor,
        meeting,
        observerAvailable:
          actor === "host" &&
          !!observerConfiguration() &&
          !entry.observerAttempt,
      },
      leave: action?.type === "end" ? entry.observerId : undefined,
    };
  });
  if (result.leave) {
    try {
      await leaveMeeting(result.leave);
    } catch {
      return reply({
        ...result.data,
        notice:
          "Session saved. The meeting host can remove the observer while the provider disconnects it.",
      });
    }
  }
  return reply(result.data);
}
