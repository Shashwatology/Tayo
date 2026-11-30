// The Scheduler desk without an account: a calendar file and a Google Calendar link, nothing sent by Tayo.
import test from "node:test";
import assert from "node:assert/strict";
import {
  googleCalendarLink,
  interviewFile,
  interviewStart,
} from "../src/lib/studio/calendar.ts";

const job = { id: "jd 1/x", role: "Senior Backend Engineer, Payments", company: "Orbital Ledger" };
const start = new Date("2026-12-04T09:30:00Z");

test("an interview becomes a one-hour calendar file any calendar can open", () => {
  const file = interviewFile(job, start, new Date("2026-11-30T10:00:00Z"));
  assert.ok(file.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n"));
  assert.ok(file.endsWith("END:VEVENT\r\nEND:VCALENDAR\r\n"));
  assert.match(file, /\r\nUID:jd_1_x-interview@tayo\r\n/);
  assert.match(file, /\r\nDTSTAMP:20261130T100000Z\r\n/);
  assert.match(file, /\r\nDTSTART:20261204T093000Z\r\nDTEND:20261204T103000Z\r\n/);
  // A comma in the title is escaped, as the format requires.
  assert.match(file, /\r\nSUMMARY:Orbital Ledger • Senior Backend Engineer\\, Payments interview\r\n/);
  assert.doesNotMatch(file, /ATTENDEE|ORGANIZER/, "no guests");
});

test("the Google Calendar link opens a filled-in new event and carries nothing else", () => {
  const link = new URL(googleCalendarLink(job, start));
  assert.equal(link.origin + link.pathname, "https://calendar.google.com/calendar/render");
  assert.deepEqual(Object.fromEntries(link.searchParams), {
    action: "TEMPLATE",
    text: "Orbital Ledger • Senior Backend Engineer, Payments interview",
    dates: "20261204T093000Z/20261204T103000Z",
  });
});

test("a start that is not a time is refused", () => {
  assert.equal(interviewStart(""), null);
  assert.equal(interviewStart("next week"), null);
  assert.equal(interviewStart("2026-12-04T15:00").getFullYear(), 2026);
});
