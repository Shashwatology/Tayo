import test from "node:test";
import assert from "node:assert/strict";
import { newRoom, transition } from "../src/lib/shield/model.ts";
import {
  decide,
  digest,
  RoomError,
  serveRoom,
} from "../src/lib/shield/rooms.ts";

const now = Date.parse("2026-11-30T12:00:00Z");
const key = "ab".repeat(32);
const wrongKey = "cd".repeat(32);
const host = { uid: "host-account" };
const stranger = { uid: "another-account" };
const candidate = { invite: key };
const observer = "0f8fad5b-d9cb-469f-a165-70867728950e";
const meeting = "https://meet.google.com/abc-defg-hij";

/** A shared room as the server stores it. `live` is one the interviewer has started, with an observer in the meeting. */
function entry(extra = {}) {
  return {
    host: host.uid,
    digest: digest(key).toString("hex"),
    room: newRoom("Engineer", "browser", now),
    meeting,
    ...extra,
  };
}
function live() {
  let room = newRoom("Engineer", "browser", now);
  room = transition(room, "candidate", { type: "consent" }, now);
  room = transition(room, "host", { type: "start" }, now);
  room = transition(room, "host", { type: "probe", index: 1 }, now);
  return entry({ room, observerId: observer, observerAttempt: "attempt-1" });
}

/** The store the rules run against here. A write is applied only when the step returns, as in a transaction. */
function memoryRooms(first) {
  const rooms = new Map([["room1", structuredClone(first)]]);
  return {
    rooms,
    async change(id, step) {
      const outcome = step(rooms.get(id));
      if (outcome.write === "delete") rooms.delete(id);
      else if (outcome.write)
        rooms.set(id, { ...rooms.get(id), room: outcome.write.room });
      return outcome;
    },
  };
}
function setup(first) {
  const store = memoryRooms(first);
  const left = [];
  const ask = (caller, operation, action = null, at = now) =>
    serveRoom(
      store,
      async (id) => void left.push(id),
      { id: "room1", caller, operation, action, observerReady: true },
      () => at,
    );
  return { store, left, ask };
}
const refused = (status, message) => (error) =>
  error instanceof RoomError &&
  error.status === status &&
  message.test(error.message);

test("the invite key cannot delete the room: it is refused, the record stays and the observer stays", async () => {
  const before = live();
  const { store, left, ask } = setup(before);
  await assert.rejects(
    ask(candidate, "delete"),
    refused(403, /^Only the interviewer can delete this room\.$/),
  );
  assert.deepEqual(store.rooms.get("room1"), before);
  assert.deepEqual(left, []);
  // The candidate still reads the same record afterwards.
  const seen = await ask(candidate, "read");
  assert.equal(seen.actor, "candidate");
  assert.deepEqual(seen.room.log, before.room.log);
  assert.equal(seen.room.log.length, 4);
});

test("the host deletes the room, and only then is the observer dismissed", async () => {
  const { store, left, ask } = setup(live());
  assert.deepEqual(await ask(host, "delete"), { deleted: true });
  assert.equal(store.rooms.has("room1"), false);
  assert.deepEqual(left, [observer]);
  for (const caller of [host, candidate])
    await assert.rejects(ask(caller, "read"), refused(404, /unavailable/));

  const quiet = setup(entry());
  assert.deepEqual(await quiet.ask(host, "delete"), { deleted: true });
  assert.equal(quiet.store.rooms.size, 0);
  assert.deepEqual(quiet.left, [], "no observer was ever invited");
});

test("a wrong key, another account and an expired room can delete nothing and learn nothing", async () => {
  const before = live();
  const { store, left, ask } = setup(before);
  for (const caller of [{ invite: wrongKey }, stranger])
    for (const operation of ["read", "delete"])
      await assert.rejects(
        ask(caller, operation),
        refused(404, /^Session unavailable\.$/),
      );
  for (const caller of [host, candidate])
    await assert.rejects(
      ask(caller, "delete", null, before.room.expires),
      refused(404, /expired/),
    );
  assert.deepEqual(store.rooms.get("room1"), before);
  assert.deepEqual(left, []);
});

test("nothing the candidate does dismisses the observer", async () => {
  const { left, ask } = setup(live());
  await ask(candidate, "read");
  await assert.rejects(ask(candidate, "delete"), refused(403, /interviewer/));
  await assert.rejects(
    ask(candidate, "change", { type: "end" }),
    refused(409, /Only the interviewer can close a live session/),
  );
  await assert.rejects(
    ask(candidate, "change", { type: "probe", index: 0 }),
    refused(409, /interview prompt/),
  );
  assert.deepEqual(left, []);
  // The interviewer reading or adding a follow-up leaves it in place too. Closing the session ends it.
  await ask(host, "read");
  await ask(host, "change", { type: "probe", index: 0 });
  assert.deepEqual(left, []);
  assert.equal((await ask(host, "change", { type: "end" })).room.stage, "closed");
  assert.deepEqual(left, [observer]);
});

test("each side keeps its own steps, and a refused step changes nothing", async () => {
  const { store, ask } = setup(entry());
  const invited = structuredClone(store.rooms.get("room1"));
  assert.equal((await ask(candidate, "read")).meeting, "", "no meeting link before the session is live");
  const asHost = await ask(host, "read");
  assert.deepEqual(
    [asHost.actor, asHost.meeting, asHost.observerAvailable],
    ["host", meeting, true],
  );
  assert.equal((await ask(candidate, "read")).observerAvailable, false);
  await assert.rejects(
    ask(host, "change", { type: "consent" }),
    refused(409, /Candidate consent is required once/),
  );
  await assert.rejects(
    ask(host, "change", { type: "start" }),
    refused(409, /Complete candidate preflight first/),
  );
  await assert.rejects(
    ask(candidate, "change", { type: "erase" }),
    refused(409, /Unknown session action/),
  );
  assert.deepEqual(store.rooms.get("room1"), invited);

  assert.equal((await ask(candidate, "change", { type: "consent" })).room.stage, "ready");
  await assert.rejects(
    ask(candidate, "change", { type: "start" }),
    refused(409, /Complete candidate preflight first/),
  );
  assert.equal((await ask(host, "change", { type: "start" })).room.stage, "live");
  assert.equal(store.rooms.get("room1").room.stage, "live");
  assert.equal((await ask(candidate, "read")).meeting, meeting);
  assert.equal(store.rooms.get("room1").host, host.uid, "a change stores the room and nothing else");
});

test("an observer can be invited only by the host, once, where the deployment has one", () => {
  const offered = (stored, caller, ready) =>
    decide(stored, caller, "read", null, now, ready).data.observerAvailable;
  assert.equal(offered(entry(), host, true), true);
  assert.equal(offered(entry(), host, false), false);
  assert.equal(offered(entry({ observerAttempt: "attempt-1" }), host, true), false);
  assert.equal(offered(entry(), candidate, true), false);
});

test("deciding a request never alters the stored room itself", () => {
  const stored = live();
  const copy = structuredClone(stored);
  decide(stored, host, "change", { type: "probe", index: 2 }, now, true);
  decide(stored, host, "delete", null, now, true);
  assert.throws(() => decide(stored, candidate, "delete", null, now, true), refused(403, /interviewer/));
  assert.throws(() => decide(undefined, host, "delete", null, now, true), refused(404, /unavailable/));
  assert.deepEqual(stored, copy);
});

test("a delete stands when the meeting provider cannot be reached, and the answer says so", async () => {
  const store = memoryRooms(live());
  const answer = await serveRoom(
    store,
    async () => {
      throw new Error("provider down");
    },
    { id: "room1", caller: host, operation: "delete", action: null, observerReady: true },
    () => now,
  );
  assert.equal(answer.deleted, true);
  assert.match(answer.notice, /remove the observer/);
  assert.equal(store.rooms.size, 0);
});
