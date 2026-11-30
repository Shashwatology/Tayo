import "server-only";
import { randomBytes } from "node:crypto";
import { AccountError, adminStore, requireAccount } from "@/lib/account/server";
import { newRoom, type Action } from "./model";
import { leaveMeeting, observerConfiguration } from "./observer";
import {
  digest,
  RoomError,
  serveRoom,
  type Caller,
  type Entry,
  type Operation,
  type RoomStore,
} from "./rooms";

/** A room as Firestore holds it: the entry the rules read, and the stamp its TTL policy removes it by. */
type Stored = Entry & {
  expiresAt: Date | import("firebase-admin/firestore").Timestamp;
};
export const reply = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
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
  } satisfies Stored);
  return reply({ id: doc.id, token, room, meeting }, 201);
}
export async function serveSession(
  request: Request,
  id: string,
  operation: Operation,
) {
  if (!/^[a-zA-Z0-9]{20}$/.test(id))
    throw new AccountError(404, "Session unavailable.");
  const key = request.headers.get("x-tayo-invite");
  if (key !== null && !/^[a-f0-9]{64}$/.test(key))
    throw new AccountError(404, "Session unavailable.");
  // A request that carries an invite key is the candidate's, whatever else it carries. Only a request
  // without one is checked against the signed-in account that created the room.
  const caller: Caller = key
    ? { invite: key }
    : { uid: (await requireAccount(request)).uid };
  const action =
    operation === "change" ? ((await input(request)) as Action) : null;
  const db = await adminStore();
  const rooms = db.collection("shieldRooms");
  const store: RoomStore = {
    change: (roomId, step) =>
      db.runTransaction(async (tx) => {
        const doc = rooms.doc(roomId);
        const outcome = step((await tx.get(doc)).data() as Entry | undefined);
        if (outcome.write === "delete") tx.delete(doc);
        else if (outcome.write) tx.update(doc, { room: outcome.write.room });
        return outcome;
      }),
  };
  try {
    return reply(
      await serveRoom(store, leaveMeeting, {
        id,
        caller,
        operation,
        action,
        observerReady: !!observerConfiguration(),
      }),
    );
  } catch (error) {
    // The room rules refuse with their own error. The routes build their answer from AccountError.
    if (error instanceof RoomError)
      throw new AccountError(error.status, error.message);
    throw error;
  }
}
