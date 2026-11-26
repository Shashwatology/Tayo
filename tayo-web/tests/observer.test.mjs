import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import {
  attemptTag,
  observerDisposition,
  validAttempt,
  validDelivery,
} from "../src/lib/shield/observer.ts";
test("late callbacks from an issued observer disconnect after closure or erasure", () => {
  const tag = attemptTag("fixture", "room", "attempt");
  assert.equal(validAttempt("fixture", "room", "attempt", tag), true);
  assert.equal(validAttempt("fixture", "another room", "attempt", tag), false);
  assert.equal(
    observerDisposition(false, "bot.in_call_not_recording"),
    "disconnect",
  );
  assert.equal(observerDisposition(false, "bot.done"), "ignore");
  assert.equal(
    observerDisposition(true, "bot.in_call_not_recording"),
    "record",
  );
});
test("meeting lifecycle webhook requires a fresh signature over the original payload", () => {
  const id = "msg_fixture_v1";
  const stamp = "1795694400";
  const now = Number(stamp) * 1000;
  const key = Buffer.from("local-fixture-key");
  const body = JSON.stringify({ event: "bot.done" });
  const signature = createHmac("sha256", key)
    .update([id, stamp, body].join("."))
    .digest("base64");
  const headers = new Headers({
    "webhook-id": id,
    "webhook-timestamp": stamp,
    "webhook-signature": "v1," + signature,
  });
  const secret = "whsec_" + key.toString("base64");
  assert.equal(validDelivery(secret, headers, body, now), true);
  assert.equal(validDelivery(secret, headers, body + " ", now), false);
  assert.equal(validDelivery(secret, headers, body, now + 301000), false);
  assert.equal(validDelivery(secret, new Headers(), body, now), false);
});
