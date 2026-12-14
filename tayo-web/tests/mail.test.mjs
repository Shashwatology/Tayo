import test from "node:test";
import assert from "node:assert/strict";
import {
  mailSettings,
  reminderMinutes,
  schedulerAllowed,
  seenAt,
  siteOrigin,
  validAddress,
} from "../src/lib/mail/settings.ts";
import {
  escapeHtml,
  firstName,
  istTime,
  reminderLetter,
  sheetLetter,
  welcomeLetter,
} from "../src/lib/mail/letters.ts";
import {
  claimReminder,
  limits,
  memoryBook,
  remindDue,
  resumeAdded,
  sheetAllowed,
  signedIn,
  welcomed,
} from "../src/lib/mail/journal.ts";

const gmail = { SMTP_HOST: "smtp.gmail.com", SMTP_USER: "sender@example.org", SMTP_PASS: "abcd efgh ijkl mnop" };
const minute = 60_000;
const start = Date.parse("2026-11-28T08:00:00Z");
const who = { uid: "u1", email: "person@example.org", name: "Asha Rao" };

test("mail is off until a host, a user and a password are all set", () => {
  assert.equal(mailSettings({}), null);
  for (const name of Object.keys(gmail)) assert.equal(mailSettings({ ...gmail, [name]: "" }), null, name);
  assert.equal(mailSettings({ ...gmail, SMTP_PASS: "   " }), null);
  assert.equal(mailSettings({ ...gmail, SMTP_PORT: "port" }), null);
  assert.equal(mailSettings({ ...gmail, SMTP_PORT: "70000" }), null);
  assert.equal(mailSettings({ ...gmail, MAIL_FROM: "not an address" }), null);
});

test("Gmail on 465 uses TLS from the first byte and an app password without its display spaces", () => {
  assert.deepEqual(mailSettings(gmail), {
    host: "smtp.gmail.com", port: 465, secure: true, requireTLS: false,
    user: "sender@example.org", pass: "abcdefghijklmnop", from: "Tayo <sender@example.org>",
  });
  assert.equal(mailSettings({ ...gmail, SMTP_HOST: "mail.example.org", SMTP_PASS: " two words " }).pass, "two words");
});

test("on a plain port the password waits for STARTTLS, except on this machine", () => {
  const submission = mailSettings({ ...gmail, SMTP_PORT: "587" });
  assert.deepEqual([submission.secure, submission.requireTLS], [false, true]);
  const local = mailSettings({ ...gmail, SMTP_HOST: "127.0.0.1", SMTP_PORT: "2525" });
  assert.deepEqual([local.secure, local.requireTLS], [false, false]);
  assert.equal(mailSettings({ ...gmail, SMTP_PORT: "587", SMTP_SECURE: "true" }).secure, true);
  assert.equal(mailSettings({ ...gmail, SMTP_SECURE: "false" }).requireTLS, true);
});

test("the sender line cannot carry a second header, and a reply address must be a real one", () => {
  const settings = mailSettings({ ...gmail, MAIL_FROM: "Tayo team <hello@example.org>\r\nBcc: other@example.org", MAIL_REPLY_TO: "help@example.org" });
  assert.equal(settings, null, "a sender line that hides a header is refused");
  const fine = mailSettings({ ...gmail, MAIL_FROM: " Tayo team <hello@example.org> ", MAIL_REPLY_TO: "help@example.org" });
  assert.equal(fine.from, "Tayo team <hello@example.org>");
  assert.equal(fine.replyTo, "help@example.org");
  assert.equal(mailSettings({ ...gmail, MAIL_REPLY_TO: "a@b.c, d@e.f" }).replyTo, undefined);
});

test("a recipient is one plain mailbox", () => {
  for (const good of ["a@b.co", "first.last+tag@sub.example.org"]) assert.equal(validAddress(good), true, good);
  for (const bad of [undefined, null, 7, "", "a@b", "a b@c.de", "a@b.c, d@e.f", "a@b.c\nBcc: x@y.z", "Name <a@b.co>", "a@b.co;c@d.ef", "x".repeat(250) + "@b.co"])
    assert.equal(validAddress(bad), false, String(bad));
});

test("the reminder waits thirty minutes unless the deployment sets another sensible number", () => {
  assert.equal(reminderMinutes({}), 30);
  assert.equal(reminderMinutes({ RESUME_REMINDER_MINUTES: "2" }), 2);
  assert.equal(reminderMinutes({ RESUME_REMINDER_MINUTES: "0" }), 0);
  for (const bad of ["", " ", "soon", "-5", "99999", "NaN"]) assert.equal(reminderMinutes({ RESUME_REMINDER_MINUTES: bad }), 30, bad);
});

test("links in a letter point at the configured site, then at the address the request used", () => {
  const request = "https://preview.example.org/api/auth/session";
  assert.equal(siteOrigin(request, {}), "https://preview.example.org");
  assert.equal(siteOrigin(request, { TAYO_APP_ORIGIN: "https://tayo.example/app" }), "https://tayo.example");
  assert.equal(siteOrigin(request, { VERCEL_PROJECT_PRODUCTION_URL: "tayo.vercel.example" }), "https://tayo.vercel.example");
  assert.equal(siteOrigin(request, { TAYO_APP_ORIGIN: "http://insecure.example" }), "https://preview.example.org");
  assert.equal(siteOrigin("http://localhost:3000/x", {}), "http://localhost:3000");
  assert.equal(siteOrigin("http://insecure.example/x", {}), "");
});

test("the address a request came in on is the one the visitor used, not the server's internal one", () => {
  const internal = "http://localhost:3000/api/auth/session";
  assert.equal(seenAt(internal, null, null), "http://localhost:3000");
  assert.equal(seenAt(internal, "127.0.0.1:56500", null), "http://127.0.0.1:56500");
  assert.equal(seenAt(internal, "tayo.example", "https"), "https://tayo.example");
  assert.equal(seenAt(internal, "tayo.example, proxy.internal", "https, http"), "https://tayo.example");
  assert.equal(seenAt("https://tayo.example/x", "tayo.example", "ftp"), "https://tayo.example");
  for (const odd of ["evil.example/path", "user@evil.example", "a b", "evil.example\\x"])
    assert.equal(seenAt(internal, odd, "https"), "http://localhost:3000", odd);
  assert.equal(seenAt("not a url", "tayo.example", "https"), "");
  // A forged host can only ever reach the sender's own inbox, and a non-https one is dropped anyway.
  assert.equal(siteOrigin(seenAt(internal, "evil.example", "http"), {}), "");
  assert.equal(siteOrigin(seenAt(internal, "evil.example", "https"), { VERCEL_PROJECT_PRODUCTION_URL: "tayo.example" }), "https://tayo.example");
});

test("only a scheduler holding the whole secret may run the reminders", () => {
  const env = { CRON_SECRET: "0123456789abcdef0123" };
  assert.equal(schedulerAllowed("Bearer 0123456789abcdef0123", env), true);
  for (const header of [null, "", "0123456789abcdef0123", "Bearer 0123456789abcdef012", "Bearer 0123456789abcdef0124", "Bearer 0123456789abcdef0123 x", "bearer 0123456789abcdef0123"])
    assert.equal(schedulerAllowed(header, env), false, String(header));
  assert.equal(schedulerAllowed("Bearer short", { CRON_SECRET: "short" }), false, "a short secret keeps the route shut");
  assert.equal(schedulerAllowed("Bearer ", {}), false);
  assert.equal(schedulerAllowed("Bearer undefined", {}), false);
});

test("the welcome letter greets by first name, links to the studio and promises nothing", () => {
  const letter = welcomeLetter({ name: "Asha Rao", origin: "https://tayo.example", reminderMinutes: 30 });
  assert.equal(letter.subject, "Welcome to Tayo, Asha");
  assert.match(letter.text, /^Hi Asha,/);
  assert.match(letter.text, /Add your résumé: https:\/\/tayo\.example\/studio\?tab=map/);
  assert.match(letter.text, /no résumé in 30 minutes, Tayo sends one reminder\. That is the only nudge\./);
  assert.match(letter.text, /Tayo does not promise interviews or offers\./);
  assert.doesNotMatch(letter.text, /<[a-z]/i);
  assert.match(letter.html, /href="https:\/\/tayo\.example\/studio\?tab=map"/);
  assert.match(letter.html, /Tayo does not promise interviews or offers\./);
  assert.doesNotMatch(letter.html + letter.text, /guarantee|will get you|land (you )?(an? )?(interview|offer)/i);
  assert.match(welcomeLetter({ name: "A", origin: "https://tayo.example", reminderMinutes: 60 }).text, /no résumé in an hour/);
  assert.match(welcomeLetter({ name: "A", origin: "https://tayo.example", reminderMinutes: 120 }).text, /no résumé in 2 hours/);
  assert.match(welcomeLetter({ name: "A", origin: "https://tayo.example", reminderMinutes: 1 }).text, /no résumé in 1 minute,/);
  assert.match(welcomeLetter({ name: "A", origin: "https://tayo.example", reminderMinutes: 0 }).text, /no résumé soon/);
});

test("a name is never trusted as markup, and an odd one is simply left out", () => {
  assert.equal(firstName("  Asha   Rao "), "Asha");
  assert.equal(firstName("O’Neil-Smith Jr."), "O’Neil-Smith");
  assert.equal(firstName("ஆஷா ராவ்"), "ஆஷா");
  for (const odd of ["", "<script>alert(1)</script>", "a@b.co", "x".repeat(41), "12345"]) assert.equal(firstName(odd), "", odd);
  const letter = welcomeLetter({ name: "<img src=x onerror=alert(1)>", origin: "https://tayo.example", reminderMinutes: 30 });
  assert.equal(letter.subject, "Welcome to Tayo");
  assert.match(letter.text, /^Hi,/);
  assert.doesNotMatch(letter.html, /<img/);
  assert.equal(escapeHtml(`<a href="x">Tom & 'Jo'</a>`), "&lt;a href=&quot;x&quot;&gt;Tom &amp; &#39;Jo&#39;&lt;/a&gt;");
});

test("a letter never links anywhere but the site it was sent from", () => {
  for (const origin of ["javascript:alert(1)", "http://insecure.example", "", "https://user:pass@tayo.example"]) {
    const letter = reminderLetter({ name: "Asha", origin });
    assert.doesNotMatch(letter.html, /href=/, origin);
    assert.doesNotMatch(letter.text, /Add your résumé: /, origin);
  }
  assert.match(reminderLetter({ name: "Asha", origin: "http://localhost:3000" }).html, /href="http:\/\/localhost:3000\/studio\?tab=map"/);
});

test("the reminder says what to do and that it is the only one", () => {
  const letter = reminderLetter({ name: "Asha Rao", origin: "https://tayo.example" });
  assert.equal(letter.subject, "Your Tayo studio is waiting for a résumé");
  assert.match(letter.text, /1\. Open your studio and go to Career map\./);
  assert.match(letter.text, /3\. Press Build career map\./);
  assert.match(letter.text, /This is the only reminder Tayo sends about this\./);
  assert.match(letter.html, /One step left: your résumé\./);
});

const numbers = {
  target: "Software Engineer", readAt: Date.UTC(2026, 10, 28, 8, 35), boardsRead: 45, boardsMissed: 2,
  companies: 31, openings: 5210, matching: 412,
  top: [
    { company: "Example Co", role: "Software Engineer, Payments", location: "Bengaluru", url: "https://jobs.example.com/1" },
    { company: "Other <b>Co</b>", role: "Backend Engineer", location: "", url: "javascript:alert(1)" },
    ...Array.from({ length: 6 }, (_, i) => ({ company: "C" + i, role: "Role " + i, location: "Remote", url: "https://jobs.example.com/x" + i })),
  ],
};

test("the sheet letter gives the real numbers, the closest matches and the limits of what Tayo did", () => {
  const letter = sheetLetter({ name: "Asha Rao", origin: "https://tayo.example", fileName: "Tayo-company-sheet-2026-11-28.xlsx", ...numbers });
  assert.equal(letter.subject, "Your company sheet: 31 employers have roles that match Software Engineer");
  assert.match(letter.text, /Tayo read 45 employer job boards on 28 Nov 2026, 2:05 pm IST and found 5,210 open roles\. 2 boards could not be reached and are marked in the sheet\./i);
  assert.match(letter.text, /412 of them match Software Engineer, at 31 employers\. The file is attached as Tayo-company-sheet-2026-11-28\.xlsx\./);
  assert.match(letter.text, /1\. Software Engineer, Payments · Example Co · Bengaluru\n {3}https:\/\/jobs\.example\.com\/1/);
  assert.match(letter.text, /Tayo has not applied to anything and has not contacted anyone\./);
  assert.match(letter.text, /Tayo does not promise interviews or offers\./);
  assert.equal((letter.text.match(/^\d\. /gm) ?? []).length, 5, "five matches at most");
  assert.match(letter.html, /href="https:\/\/jobs\.example\.com\/1"/);
  assert.doesNotMatch(letter.html, /javascript:/);
  assert.doesNotMatch(letter.html, /<b>Co<\/b>/);
  assert.match(letter.html, /Other &lt;b&gt;Co&lt;\/b&gt;/);
});

test("the sheet letter stays truthful with one match, with none and without a target", () => {
  const base = { name: "", origin: "https://tayo.example", fileName: "sheet.xlsx", ...numbers, boardsMissed: 0 };
  const one = sheetLetter({ ...base, companies: 1, matching: 1, boardsRead: 1, openings: 1 });
  assert.equal(one.subject, "Your company sheet: 1 employer has roles that match Software Engineer");
  assert.match(one.text, /Tayo read 1 employer job board on .* and found 1 open role\.\n/);
  assert.match(one.text, /1 of them matches Software Engineer, at 1 employer\./);
  assert.doesNotMatch(one.text, /could not be reached/);
  const none = sheetLetter({ ...base, companies: 0, matching: 0, top: [] });
  assert.equal(none.subject, "Your company sheet is ready");
  assert.match(none.text, /None of them matched Software Engineer this time\./);
  assert.doesNotMatch(none.text, /Closest matches/);
  const open = sheetLetter({ ...base, target: "" });
  assert.match(open.subject, /roles that match your résumé$/);
  assert.equal(sheetLetter({ ...base, target: "Engineer\r\nBcc: x@y.z" }).subject.includes("\n"), false);
  assert.match(istTime(Date.UTC(2026, 0, 1, 18, 45)), /^2 Jan 2026, 12:15 am IST$/i);
});

test("a first sign-in is welcomed once and gets one reminder slot thirty minutes out", async () => {
  const book = memoryBook();
  assert.deepEqual(await signedIn(book, who, start, 30), { first: true, welcome: true });
  assert.equal(book.entries.get("u1").remindAt, start + 30 * minute);
  assert.deepEqual(await signedIn(book, who, start + 5_000, 30), { first: false, welcome: false }, "a send is already in flight");
  await welcomed(book, "u1", start + 6_000);
  for (const later of [minute, 60 * minute, 30 * 24 * 60 * minute])
    assert.equal((await signedIn(book, who, start + later, 30)).welcome, false);
  assert.equal(book.entries.get("u1").remindAt, start + 30 * minute, "later sign-ins do not move the reminder");
});

test("two sign-ins at the same moment produce one welcome", async () => {
  const book = memoryBook();
  const results = await Promise.all([signedIn(book, who, start, 30), signedIn(book, who, start, 30), signedIn(book, who, start, 30)]);
  assert.equal(results.filter((result) => result.welcome).length, 1);
});

test("a welcome that failed is tried again on later sign-ins, three times in all", async () => {
  const book = memoryBook();
  await signedIn(book, who, start, 30);
  assert.equal((await signedIn(book, who, start + 30_000, 30)).welcome, false, "not within a minute");
  assert.equal((await signedIn(book, who, start + minute, 30)).welcome, true);
  assert.equal((await signedIn(book, who, start + 3 * minute, 30)).welcome, true);
  assert.equal((await signedIn(book, who, start + 9 * minute, 30)).welcome, false, "three tries, then it stops");
  assert.equal(book.entries.get("u1").welcomeTries, 3);
});

test("disabled mail does not consume the welcome retry allowance", async () => {
  const book = memoryBook();
  assert.deepEqual(await signedIn(book, who, start, 30, false), { first: true, welcome: false });
  assert.equal((await signedIn(book, who, start + minute, 30, false)).welcome, false);
  assert.equal(book.entries.get("u1").welcomeTries, undefined);
  assert.equal(book.entries.get("u1").remindAt, start + 30 * minute);
  assert.equal((await signedIn(book, who, start + minute + 1, 30, true)).welcome, true);
  assert.equal(book.entries.get("u1").welcomeTries, 1);
});

test("a changed name or address is picked up at the next sign-in", async () => {
  const book = memoryBook();
  await signedIn(book, who, start, 30);
  await signedIn(book, { ...who, email: "new@example.org", name: "Asha R" }, start + minute, 30);
  assert.equal(book.entries.get("u1").email, "new@example.org");
  assert.equal(book.entries.get("u1").name, "Asha R");
});

test("adding a résumé cancels the reminder, and is recorded once", async () => {
  const book = memoryBook();
  await signedIn(book, who, start, 30);
  assert.equal(await resumeAdded(book, who, start + 10 * minute), true);
  assert.equal(book.entries.get("u1").remindAt, undefined);
  assert.equal(book.entries.get("u1").resumeAt, start + 10 * minute);
  assert.equal(await resumeAdded(book, who, start + 20 * minute), false);
  assert.equal(book.entries.get("u1").resumeAt, start + 10 * minute);
  const sent = [];
  assert.deepEqual(await remindDue(book, async (to) => sent.push(to), start + 60 * minute), { due: 0, sent: 0, failed: 0, skipped: 0 });
  assert.deepEqual(sent, []);
  const fresh = { uid: "u2", email: "b@example.org", name: "B" };
  assert.equal(await resumeAdded(book, fresh, start), true, "an account first seen through its résumé");
  assert.equal(book.entries.get("u2").remindAt, undefined);
});

test("the reminder goes out once, only after it is due and only without a résumé", async () => {
  const book = memoryBook();
  await signedIn(book, who, start, 30);
  await signedIn(book, { uid: "u2", email: "two@example.org", name: "Two" }, start + minute, 30);
  await signedIn(book, { uid: "u3", email: "three@example.org", name: "Three" }, start + 2 * minute, 30);
  await resumeAdded(book, { uid: "u3", email: "three@example.org", name: "Three" }, start + 5 * minute);
  const sent = [];
  const send = async (to) => void sent.push(to.email);
  assert.deepEqual(await remindDue(book, send, start + 29 * minute), { due: 0, sent: 0, failed: 0, skipped: 0 });
  assert.deepEqual(await remindDue(book, send, start + 30 * minute), { due: 1, sent: 1, failed: 0, skipped: 0 });
  assert.deepEqual(await remindDue(book, send, start + 45 * minute), { due: 1, sent: 1, failed: 0, skipped: 0 });
  assert.deepEqual(sent, ["person@example.org", "two@example.org"]);
  for (const later of [46, 60, 600]) assert.equal((await remindDue(book, send, start + later * minute)).sent, 0);
  assert.equal(sent.length, 2);
  assert.equal(book.entries.get("u1").remindedAt, start + 30 * minute);
  assert.equal(book.entries.get("u1").remindAt, undefined);
});

test("a résumé that arrives between the query and the send still stops the reminder", async () => {
  const book = memoryBook();
  await signedIn(book, who, start, 30);
  // The stored entry says "due" but the person has added a résumé a moment before the scheduler claims it.
  book.entries.set("u1", { ...book.entries.get("u1"), resumeAt: start + 29 * minute });
  const sent = [];
  assert.deepEqual(await remindDue(book, async (to) => sent.push(to), start + 31 * minute), { due: 1, sent: 0, failed: 0, skipped: 1 });
  assert.deepEqual(sent, []);
  assert.equal(book.entries.get("u1").remindAt, undefined, "the stale slot is cleared");
});

test("two schedulers running together send one reminder between them", async () => {
  const book = memoryBook();
  await signedIn(book, who, start, 30);
  const sent = [];
  const slow = async (to) => { await new Promise((done) => setTimeout(done, 20)); sent.push(to.email); };
  const runs = await Promise.all([remindDue(book, slow, start + 31 * minute), remindDue(book, slow, start + 31 * minute)]);
  assert.equal(sent.length, 1);
  assert.equal(runs[0].sent + runs[1].sent, 1);
  assert.equal(runs[0].skipped + runs[1].skipped, 1);
});

test("a reminder the mail server refused waits ten minutes, is tried three times, then is dropped", async () => {
  const book = memoryBook();
  await signedIn(book, who, start, 30);
  let attempts = 0;
  const refuse = async () => { attempts++; throw new Error("smtp down"); };
  let now = start + 30 * minute;
  assert.deepEqual(await remindDue(book, refuse, now), { due: 1, sent: 0, failed: 1, skipped: 0 });
  assert.equal((await remindDue(book, refuse, now + 5 * minute)).due, 0, "not before the retry time");
  now += limits.reminderRetryAfter;
  assert.equal((await remindDue(book, refuse, now)).failed, 1);
  now += limits.reminderRetryAfter;
  assert.equal((await remindDue(book, refuse, now)).failed, 1);
  now += limits.reminderRetryAfter;
  assert.deepEqual(await remindDue(book, refuse, now), { due: 1, sent: 0, failed: 0, skipped: 1 });
  assert.equal(attempts, 3);
  assert.equal(book.entries.get("u1").remindAt, undefined);
  assert.equal(book.entries.get("u1").remindedAt, undefined, "it never claims a reminder was sent");
  assert.deepEqual(await claimReminder(book, "missing", now), { send: false });
});

test("one scheduler run handles a bounded batch, oldest first", async () => {
  const book = memoryBook();
  for (let i = 0; i < 30; i++) await signedIn(book, { uid: "n" + i, email: `n${i}@example.org`, name: "" }, start + i * 1000, 30);
  const sent = [];
  const send = async (to) => void sent.push(to.email);
  assert.equal((await remindDue(book, send, start + 40 * minute)).sent, limits.batch);
  assert.equal(sent[0], "n0@example.org");
  assert.equal((await remindDue(book, send, start + 40 * minute)).sent, 30 - limits.batch);
});

test("a reminder batch can send concurrently without opening more than five SMTP exchanges", async () => {
  const book = memoryBook();
  for (let i = 0; i < 10; i++)
    await signedIn(book, { uid: `n${i}`, email: `n${i}@example.org`, name: "" }, start, 0);

  let active = 0;
  let peak = 0;
  const send = async () => {
    active++;
    peak = Math.max(peak, active);
    await new Promise((done) => setImmediate(done));
    active--;
  };

  assert.deepEqual(await remindDue(book, send, start), { due: 10, sent: 10, failed: 0, skipped: 0 });
  assert.equal(peak, 5);
});

test("a sheet is mailed at most once a minute and twelve times a day, and counts as having a résumé", async () => {
  const book = memoryBook();
  await signedIn(book, who, start, 30);
  assert.equal(await sheetAllowed(book, who, start + minute), true);
  assert.equal(book.entries.get("u1").remindAt, undefined);
  assert.equal(book.entries.get("u1").resumeAt, start + minute);
  assert.equal(await sheetAllowed(book, who, start + minute + 30_000), false);
  let now = start + minute;
  for (let i = 1; i < limits.sheetsPerDay; i++) {
    now += limits.sheetEvery;
    assert.equal(await sheetAllowed(book, who, now), true, "sheet " + (i + 1));
  }
  assert.equal(await sheetAllowed(book, who, now + limits.sheetEvery), false, "the day's allowance is used");
  assert.equal(await sheetAllowed(book, who, start + 24 * 60 * minute), true, "a new day");
  assert.equal(book.entries.get("u1").sheetsToday, 1);
  const guestless = memoryBook();
  assert.equal(await sheetAllowed(guestless, who, start), true, "an account first seen through its sheet");
  assert.equal(guestless.entries.get("u1").email, "person@example.org");
});
