import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { outreachUserAllowed, readScheduledDraft, scheduleTimeAllowed } from "../src/lib/mail/scheduled-message.ts";

const now = Date.parse("2026-12-03T12:00:00.000Z");
const draft = {
  id: randomUUID(),
  jobId: "role-from-tracker",
  to: "test@example.invalid",
  subject: "Software Engineer",
  body: "Hello,\n\nHere is the message I reviewed.\n",
  sendAt: "2026-12-03T12:05:00.000Z",
};

test("scheduled outreach preserves the approved content and accepts one mailbox", () => {
  const accepted = readScheduledDraft(draft);
  assert.deepEqual(accepted, { ...draft, sendAt: now + 300_000 });
  assert.equal(readScheduledDraft({ ...draft, to: "one@example.test,two@example.test" }), null);
  assert.equal(readScheduledDraft({ ...draft, subject: "Subject\r\nBcc: other@example.test" }), null);
  assert.equal(readScheduledDraft({ ...draft, id: "../other" }), null);
  assert.equal(readScheduledDraft({ ...draft, sendAt: "2026-12-03T12:05:00" }), null);
  assert.equal(readScheduledDraft({ ...draft, body: "x".repeat(15_001) }), null);
});

test("scheduled outreach enforces the near and far scheduling bounds and an explicit pilot allowlist", () => {
  assert.equal(scheduleTimeAllowed(now + 119_999, now), false);
  assert.equal(scheduleTimeAllowed(now + 120_000, now), true);
  assert.equal(scheduleTimeAllowed(now + 30 * 86_400_000, now), true);
  assert.equal(scheduleTimeAllowed(now + 30 * 86_400_000 + 1, now), false);
  assert.equal(outreachUserAllowed("abc", {}), false);
  assert.equal(outreachUserAllowed("", {}), false);
  assert.equal(outreachUserAllowed("abc", { TAYO_OUTREACH_ALLOWED_UIDS: "abc1, abc, def" }), true);
  assert.equal(outreachUserAllowed("abc", { TAYO_OUTREACH_ALLOWED_UIDS: "abc1, def" }), false);
});
