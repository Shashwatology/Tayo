/**
 * Who may do what in a shared room. Plain logic over a small store, so the rules run the same against
 * Firestore and in tests. `server.ts` supplies the Firestore store and the signed-in account.
 */
import { createHash, timingSafeEqual } from "node:crypto";
import { transition, type Action, type Actor, type Room } from "./model.ts";

/** What the server keeps for one shared room. */
export type Entry = {
  /** The account that created the room. Only this account is the host. */
  host: string;
  /** SHA-256 of the invite key, in hex. The key itself is never stored. */
  digest: string;
  room: Room;
  meeting: string;
  observerId?: string;
  observerAttempt?: string;
};

export class RoomError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const digest = (key: string) =>
  createHash("sha256").update(key).digest();

/** Whoever is asking: the holder of an invite key, or a signed-in account. */
export type Caller = { invite: string } | { uid: string };
export type Operation = "read" | "change" | "delete";

export type Outcome = {
  /** What to store: nothing, the changed room, or the removal of the whole room. */
  write?: { room: Room } | "delete";
  /** What the caller is told. */
  data: Record<string, unknown>;
  /** A meeting observer to dismiss once the write has gone through. */
  leave?: string;
};

/** Decides one request against the stored room. It changes nothing itself and throws a RoomError to refuse. */
export function decide(
  entry: Entry | undefined,
  caller: Caller,
  operation: Operation,
  action: Action | null,
  now: number,
  observerReady: boolean,
): Outcome {
  if (!entry || now >= entry.room.expires)
    throw new RoomError(404, "Session unavailable or expired.");
  const candidate =
    "invite" in caller &&
    timingSafeEqual(digest(caller.invite), Buffer.from(entry.digest, "hex"));
  const host = "uid" in caller && caller.uid === entry.host;
  // A wrong key or another account learns nothing, not even that the room exists.
  if (!candidate && !host) throw new RoomError(404, "Session unavailable.");
  const actor: Actor = candidate ? "candidate" : "host";
  if (operation === "delete") {
    // Deleting wipes the shared record and dismisses the meeting observer, so it is the host's alone.
    // The invite key lets its holder read the room and take the candidate's steps, nothing more.
    if (actor !== "host")
      throw new RoomError(403, "Only the interviewer can delete this room.");
    return { write: "delete", data: { deleted: true }, leave: entry.observerId };
  }
  let room = entry.room;
  if (action) {
    try {
      room = transition(room, actor, action, now);
    } catch (error) {
      throw new RoomError(
        409,
        error instanceof Error ? error.message : "Session action unavailable.",
      );
    }
  }
  const meeting =
    actor === "host" || room.stage === "live" ? entry.meeting : "";
  return {
    ...(action ? { write: { room } } : {}),
    data: {
      room,
      actor,
      meeting,
      observerAvailable:
        actor === "host" && observerReady && !entry.observerAttempt,
    },
    leave: action?.type === "end" ? entry.observerId : undefined,
  };
}

export interface RoomStore {
  /**
   * Reads one room, runs `step` on it and applies the write it asks for, all as one atomic unit.
   * When `step` throws, nothing is written. A store may run `step` more than once.
   */
  change(
    id: string,
    step: (entry: Entry | undefined) => Outcome,
  ): Promise<Outcome>;
}

export type Ask = {
  id: string;
  caller: Caller;
  operation: Operation;
  action: Action | null;
  /** Whether this deployment can invite a meeting observer at all. */
  observerReady: boolean;
};

/** Serves one request for a room and returns what the caller is told. Throws a RoomError to refuse. */
export async function serveRoom(
  store: RoomStore,
  dismiss: (observerId: string) => Promise<void>,
  ask: Ask,
  clock: () => number = Date.now,
): Promise<Record<string, unknown>> {
  const outcome = await store.change(ask.id, (entry) =>
    decide(
      entry,
      ask.caller,
      ask.operation,
      ask.action,
      clock(),
      ask.observerReady,
    ),
  );
  // Reached only after the write has gone through, so a refused request never dismisses the observer.
  if (!outcome.leave) return outcome.data;
  try {
    await dismiss(outcome.leave);
    return outcome.data;
  } catch {
    return {
      ...outcome.data,
      notice:
        "Session saved. The meeting host can remove the observer while the provider disconnects it.",
    };
  }
}
