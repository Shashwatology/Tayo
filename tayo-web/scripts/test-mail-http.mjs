// Drives sign-in, the résumé reminder and the company sheet in the production bundle against a local
// SMTP server, so every letter really travels over SMTP and is read back as the recipient would get it.
// Firebase Auth is a local stand-in, accounts live in the in-process book and the employer job boards are
// answered from fixtures: no key, no emulator and no outside service is needed.
// Run `npm run build`, then `npm run test:mail`.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { generateKeyPairSync } from "node:crypto";
import { createServer } from "node:http";
import { existsSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import next from "next";
import { SMTPServer } from "smtp-server";
import { simpleParser } from "mailparser";
import ExcelJS from "exceljs";

const web = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const projectId = "demo-tayo-mail-test";
const secret = "test-scheduler-secret-0123456789";
const sender = "sender@tayo.test";
const password = "app-password-for-tests";
const validSince = new Map();
const inbox = [];
const logins = [];
const logged = [];
let refuse = false;
let identity;
let smtp;
let nextApp;
let server;
let origin;
let consoles;

// Three employer boards answer from fixtures. Every other board is "not reached", as on a bad day.
const boardFixtures = {
  "https://boards-api.greenhouse.io/v1/boards/groww/jobs": {
    jobs: [
      { id: 11, title: "Software Engineer, Payments", absolute_url: "https://boards.greenhouse.io/groww/jobs/11", location: { name: "Bengaluru, India" } },
      { id: 12, title: "Finance Analyst", absolute_url: "https://boards.greenhouse.io/groww/jobs/12", location: { name: "Mumbai" } },
    ],
  },
  "https://api.lever.co/v0/postings/meesho?mode=json": [
    { id: "a1", text: "Senior Software Engineer", hostedUrl: "https://jobs.lever.co/meesho/a1", categories: { location: "Bengaluru" }, descriptionPlain: "React and SQL" },
  ],
  "https://api.ashbyhq.com/posting-api/job-board/notion": {
    jobs: [{ title: '=HYPERLINK("https://evil.example","Product Designer")', jobUrl: "https://jobs.ashbyhq.com/notion/x1", location: "Remote", isListed: true }],
  },
};
const boardHosts = /^https:\/\/(boards-api\.greenhouse\.io|api\.lever\.co|api\.ashbyhq\.com)\//;
let boardsDown = false;
let boardRequests;
const outside = globalThis.fetch;
// Installed before Next starts, so the server's own fetch sits on top of it.
globalThis.fetch = async (input, init) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (!boardHosts.test(url)) return outside(input, init);
  if (boardRequests) {
    boardRequests.push(url);
    await sleep(100);
  }
  const fixture = boardsDown ? undefined : boardFixtures[url];
  return Promise.resolve(fixture ? Response.json(fixture) : new Response("unavailable", { status: 503 }));
};

const part = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const unsigned = (claims) => `${part({ alg: "none", typ: "JWT" })}.${part(claims)}.`;
const seconds = () => Math.floor(Date.now() / 1000);
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

function idToken(uid, claims = {}) {
  if (!validSince.has(uid)) validSince.set(uid, seconds() - 3600);
  return unsigned({
    iss: "https://securetoken.google.com/" + projectId, aud: projectId, sub: uid, user_id: uid,
    auth_time: seconds(), iat: seconds(), exp: seconds() + 3600,
    email: uid + "@people.test", email_verified: true, name: "Asha Rao",
    firebase: { identities: {}, sign_in_provider: "google.com" },
    ...claims,
  });
}

function authStandIn(request, response) {
  let text = "";
  request.on("data", (chunk) => { text += chunk; });
  request.on("end", () => {
    const body = JSON.parse(text || "{}");
    let reply = {};
    if (request.url.endsWith("/accounts:lookup")) {
      const users = (body.localId || []).filter((uid) => validSince.has(uid)).map((uid) => ({ localId: uid, validSince: String(validSince.get(uid)) }));
      if (users.length) reply = { users };
    } else if (request.url.endsWith(":createSessionCookie")) {
      const claims = JSON.parse(Buffer.from(body.idToken.split(".")[1], "base64url"));
      reply = { sessionCookie: unsigned({ ...claims, iss: "https://session.firebase.google.com/" + projectId, iat: seconds(), exp: seconds() + body.validDuration }) };
    }
    response.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(reply));
  });
}

const listen = (handler) => new Promise((done) => {
  const listener = createServer(handler);
  listener.listen(0, "127.0.0.1", () => done(listener));
});
const close = (listener) => new Promise((done) => { listener.closeAllConnections(); listener.close(done); });

function mailServer() {
  return new Promise((done) => {
    const listener = new SMTPServer({
      // Loopback only, so the exchange is in the clear here. A real host must offer TLS or the app refuses to log in.
      disabledCommands: ["STARTTLS"],
      allowInsecureAuth: true,
      logger: false,
      onAuth(auth, session, callback) {
        logins.push(auth.username);
        if (auth.username === sender && auth.password === password) callback(null, { user: auth.username });
        else callback(new Error("Invalid username or password"));
      },
      onData(stream, session, callback) {
        if (refuse) {
          stream.resume();
          stream.on("end", () => callback(Object.assign(new Error("Mailbox unavailable"), { responseCode: 451 })));
          return;
        }
        simpleParser(stream).then((mail) => {
          inbox.push({ mail, envelope: session.envelope });
          callback();
        }, callback);
      },
    });
    listener.listen(0, "127.0.0.1", () => done(listener));
  });
}

async function letters(count, wait = 8000) {
  const until = Date.now() + wait;
  while (inbox.length < count && Date.now() < until) await sleep(40);
  assert.equal(inbox.length, count, "letters delivered so far");
  return inbox;
}
const settle = () => sleep(700);
const header = (mail, name) => String(mail.headers.get(name) ?? "");
const recipients = (entry) => entry.envelope.rcptTo.map((to) => to.address);

const session = (token) => fetch(origin + "/api/auth/session", { method: "POST", headers: token ? { Authorization: "Bearer " + token } : {} });
const scheduler = (auth, method = "GET") => fetch(origin + "/api/cron/resume-reminders", { method, headers: auth ? { Authorization: auth } : {} });
const resume = (token) => fetch(origin + "/api/account/resume", { method: "POST", headers: token ? { Authorization: "Bearer " + token } : {} });
const ask = { name: "Asha Rao", target: "Software Engineer", skills: ["React", "SQL"], tracks: ["Software engineering"], mail: true };
const sheet = (token, body = ask) => fetch(origin + "/api/studio/sheet", {
  method: "POST",
  headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
  body: JSON.stringify(body),
});
async function workbook(bytes) {
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(bytes);
  return book;
}

before(async () => {
  assert.ok(existsSync(join(web, ".next", "BUILD_ID")), "Build the Next.js app before running the mail test.");
  // Next keeps fetched job boards on disk and serves a stale copy first. Starting empty keeps this run to its fixtures.
  rmSync(join(web, ".next", "cache", "fetch-cache"), { recursive: true, force: true });
  identity = await listen(authStandIn);
  smtp = await mailServer();
  consoles = { error: console.error, info: console.info };
  for (const level of ["error", "info"])
    console[level] = (...values) => { logged.push(JSON.stringify(values)); };
  delete process.env.VERCEL;
  delete process.env.TAYO_APP_ORIGIN;
  delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
  delete process.env.RESUME_REMINDER_MINUTES;
  delete process.env.MAIL_FROM;
  delete process.env.MAIL_REPLY_TO;
  Object.assign(process.env, {
    NEXT_PUBLIC_FIREBASE_API_KEY: "demo-key", NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: projectId + ".firebaseapp.com",
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: projectId, NEXT_PUBLIC_FIREBASE_APP_ID: "demo-app",
    FIREBASE_PROJECT_ID: projectId, FIREBASE_CLIENT_EMAIL: `tester@${projectId}.iam.gserviceaccount.com`,
    FIREBASE_PRIVATE_KEY: generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" }),
    FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:" + identity.address().port,
    TAYO_ACCOUNT_BOOK: "memory",
    SMTP_HOST: "127.0.0.1", SMTP_PORT: String(smtp.server.address().port), SMTP_SECURE: "false",
    SMTP_USER: sender, SMTP_PASS: password,
    CRON_SECRET: secret,
  });
  nextApp = next({ dir: web, dev: false, hostname: "127.0.0.1" });
  await nextApp.prepare();
  server = await listen(nextApp.getRequestHandler());
  origin = "http://127.0.0.1:" + server.address().port;
}, { timeout: 180000 });

after(async () => {
  globalThis.fetch = outside;
  Object.assign(console, consoles);
  if (server) await close(server);
  await nextApp?.close();
  if (smtp) await new Promise((done) => smtp.close(done));
  if (identity) await close(identity);
});

test("a first sign-in gets one welcome letter over SMTP, and signing in again does not repeat it", async () => {
  const response = await session(idToken("first"));
  assert.equal(response.status, 200);
  assert.ok(response.headers.getSetCookie().some((value) => value.startsWith("__session=")));
  const [{ mail, envelope }] = await letters(1);
  assert.deepEqual(logins, [sender], "the app logged in to the mail server with the configured account");
  assert.equal(envelope.mailFrom.address, sender);
  assert.deepEqual(envelope.rcptTo.map((to) => to.address), ["first@people.test"]);
  assert.equal(mail.from.text, `"Tayo" <${sender}>`);
  assert.equal(mail.subject, "Welcome to Tayo, Asha");
  assert.equal(header(mail, "x-tayo-letter"), "welcome");
  assert.equal(header(mail, "auto-submitted"), "auto-generated");
  assert.match(mail.text, /^Hi Asha,/);
  assert.ok(mail.text.includes(`Add your résumé: ${origin}/studio?tab=map`), "the link points at the site that was signed in to");
  assert.match(mail.text, /no résumé in 30 minutes, Tayo sends one reminder/);
  assert.match(mail.text, /Tayo does not promise interviews or offers\./);
  assert.ok(mail.html.includes(`href="${origin}/studio?tab=map"`));
  assert.equal(mail.attachments.length, 0);

  assert.equal((await session(idToken("first"))).status, 200);
  await settle();
  assert.equal(inbox.length, 1, "the second sign-in sent nothing");
  assert.ok(logged.some((line) => line.includes("Tayo letter sent") && line.includes('"kind":"welcome"')));
  assert.ok(logged.every((line) => !line.includes("people.test") && !line.includes("Asha")), "logs carry no address and no name");
});

test("a sign-in succeeds even when the mail server refuses the letter, and the log says only why", async () => {
  refuse = true;
  try {
    const response = await session(idToken("refused"));
    assert.equal(response.status, 200);
    assert.ok(response.headers.getSetCookie().some((value) => value.startsWith("__session=")));
    await settle();
  } finally {
    refuse = false;
  }
  assert.equal(inbox.length, 1);
  const failure = logged.find((line) => line.includes("Tayo mail step failed"));
  assert.ok(failure, "the failure was logged");
  assert.match(failure, /"step":"welcome"/);
  assert.match(failure, /451/);
  assert.ok(!failure.includes("people.test") && !failure.includes("Mailbox unavailable"));
});

test("an account without a verified address is signed in and not written to", async () => {
  for (const claims of [{ email_verified: false }, { email: undefined }, { email: "two@people.test, third@people.test" }])
    assert.equal((await session(idToken("unverified", claims))).status, 200);
  await settle();
  assert.equal(inbox.length, 1);
});

test("the reminder route answers only a scheduler holding the secret", async () => {
  for (const auth of [undefined, "Bearer wrong-secret-of-the-same-size-00", "Bearer " + secret.slice(0, -1), secret, "Basic " + secret]) {
    const response = await scheduler(auth);
    assert.equal(response.status, 401, String(auth));
    assert.deepEqual(await response.json(), { error: "Not allowed." });
  }
  const saved = process.env.CRON_SECRET;
  delete process.env.CRON_SECRET;
  try {
    assert.equal((await scheduler("Bearer " + secret)).status, 401, "no secret configured keeps the route shut");
    assert.equal((await scheduler("Bearer undefined")).status, 401);
  } finally {
    process.env.CRON_SECRET = saved;
  }
  assert.equal((await resume()).status, 401, "the résumé route needs an account");
  assert.equal(inbox.length, 1);
});

test("nobody is reminded before the wait is over", async () => {
  const response = await scheduler("Bearer " + secret);
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control"), /no-store/);
  assert.deepEqual(await response.json(), { due: 0, sent: 0, failed: 0, skipped: 0, mail: true });
  assert.equal(inbox.length, 1);
});

test("when the wait is over, an account without a résumé gets one reminder and an account with one gets none", async () => {
  process.env.RESUME_REMINDER_MINUTES = "0";
  try {
    assert.equal((await session(idToken("waiting", { name: "Ravi Kumar" }))).status, 200);
    assert.equal((await session(idToken("ready", { name: "Meera" }))).status, 200);
    await letters(3);
    assert.deepEqual(inbox.slice(1).map((entry) => entry.mail.subject).sort(), ["Welcome to Tayo, Meera", "Welcome to Tayo, Ravi"]);
    assert.match(inbox.find((entry) => recipients(entry)[0] === "waiting@people.test").mail.text, /no résumé soon, Tayo sends one reminder/);

    const noted = await resume(idToken("ready"));
    assert.equal(noted.status, 200);
    assert.deepEqual(await noted.json(), { ok: true });

    const run = await scheduler("Bearer " + secret, "POST");
    assert.deepEqual(await run.json(), { due: 1, sent: 1, failed: 0, skipped: 0, mail: true });
    const [, , , { mail, envelope }] = await letters(4);
    assert.deepEqual(envelope.rcptTo.map((to) => to.address), ["waiting@people.test"]);
    assert.equal(mail.subject, "Your Tayo studio is waiting for a résumé");
    assert.equal(header(mail, "x-tayo-letter"), "reminder");
    assert.match(mail.text, /^Hi Ravi,/);
    assert.match(mail.text, /This is the only reminder Tayo sends about this\./);
    assert.ok(mail.html.includes(`href="${origin}/studio?tab=map"`));

    assert.deepEqual(await (await scheduler("Bearer " + secret)).json(), { due: 0, sent: 0, failed: 0, skipped: 0, mail: true });
    await settle();
    assert.equal(inbox.length, 4, "the reminder is sent once");
  } finally {
    delete process.env.RESUME_REMINDER_MINUTES;
  }
});

test("a reminder the mail server refuses is counted as failed and is not marked as sent", async () => {
  process.env.RESUME_REMINDER_MINUTES = "0";
  refuse = true;
  try {
    assert.equal((await session(idToken("unlucky"))).status, 200);
    await settle();
    assert.deepEqual(await (await scheduler("Bearer " + secret)).json(), { due: 1, sent: 0, failed: 1, skipped: 0, mail: true });
  } finally {
    refuse = false;
    delete process.env.RESUME_REMINDER_MINUTES;
  }
  assert.equal(inbox.length, 4);
  assert.deepEqual(await (await scheduler("Bearer " + secret)).json(), { due: 0, sent: 0, failed: 0, skipped: 0, mail: true }, "the retry waits ten minutes");
});

test("with no mail account set up, sign-in works and nothing is attempted", async () => {
  const saved = process.env.SMTP_PASS;
  delete process.env.SMTP_PASS;
  const attempts = logins.length;
  try {
    assert.equal((await session(idToken("quiet"))).status, 200);
    await settle();
    assert.deepEqual(await (await scheduler("Bearer " + secret)).json(), { due: 0, sent: 0, failed: 0, skipped: 0, mail: false });
  } finally {
    process.env.SMTP_PASS = saved;
  }
  assert.equal(inbox.length, 4);
  assert.equal(logins.length, attempts, "the mail server was not contacted");
});

test("a different password of the same length is used after previous sends", async () => {
  const saved = process.env.SMTP_PASS;
  const wrong = "x".repeat(password.length);
  process.env.SMTP_PASS = wrong;
  try {
    assert.equal((await session(idToken("locked-out"))).status, 200);
    await settle();
  } finally {
    process.env.SMTP_PASS = saved;
  }
  assert.equal(inbox.length, 4);
  const failure = logged.filter((line) => line.includes("Tayo mail step failed")).at(-1);
  assert.match(failure, /EAUTH/);
  assert.ok(!failure.includes(wrong) && !failure.includes(password));
});

test("a valid career map request cancels the reminder when the employer boards are down", async () => {
  process.env.RESUME_REMINDER_MINUTES = "0";
  boardsDown = true;
  const before = inbox.length;
  try {
    const token = idToken("boards-down");
    assert.equal((await session(token)).status, 200);
    await letters(before + 1);
    assert.equal((await sheet(token, { ...ask, mail: false })).status, 502);
    assert.deepEqual(await (await scheduler("Bearer " + secret)).json(), { due: 0, sent: 0, failed: 0, skipped: 0, mail: true });
    assert.equal(inbox.length, before + 1);
  } finally {
    boardsDown = false;
    delete process.env.RESUME_REMINDER_MINUTES;
  }
});

test("building the career map's sheet mails a real Excel file to the signed-in account, once a minute at most", async () => {
  const before = inbox.length;
  assert.equal((await sheet()).status, 401, "the sheet needs an account where sign-in is set up");
  assert.equal((await sheet(idToken("builder"), { ...ask, skills: ["Not a skill Tayo knows"] })).status, 400);
  assert.equal(inbox.length, before);

  const response = await sheet(idToken("builder"));
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control"), /no-store/);
  const answer = await response.json();
  assert.match(answer.fileName, /^Tayo-company-sheet-\d{4}-\d{2}-\d{2}\.xlsx$/);
  assert.equal(answer.delivery, "sent");
  assert.deepEqual(
    { ...answer.numbers, readAt: 0, top: answer.numbers.top.map((row) => row.role) },
    { target: "Software Engineer", readAt: 0, boardsRead: 3, boardsMissed: 44, companies: 2, openings: 4, matching: 2, top: ["Software Engineer, Payments", "Senior Software Engineer"] },
  );
  const bytes = Buffer.from(answer.file, "base64");
  assert.equal(bytes.subarray(0, 2).toString(), "PK", "an xlsx is a zip file");

  const { mail, envelope } = (await letters(before + 1)).at(-1);
  assert.deepEqual(envelope.rcptTo.map((to) => to.address), ["builder@people.test"]);
  assert.equal(mail.subject, "Your company sheet: 2 employers have roles that match Software Engineer");
  assert.equal(header(mail, "x-tayo-letter"), "sheet");
  assert.match(mail.text, /Tayo read 3 employer job boards on .* IST and found 4 open roles\. 44 boards could not be reached and are marked in the sheet\./);
  assert.match(mail.text, /2 of them match Software Engineer, at 2 employers\./);
  assert.match(mail.text, /1\. Software Engineer, Payments · Groww · Bengaluru, India\n {3}https:\/\/boards\.greenhouse\.io\/groww\/jobs\/11/);
  assert.match(mail.text, /Tayo has not applied to anything and has not contacted anyone\./);
  assert.equal(mail.attachments.length, 1);
  const [attachment] = mail.attachments;
  assert.equal(attachment.filename, answer.fileName);
  assert.equal(attachment.contentType, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  assert.ok(attachment.content.equals(bytes), "the attachment is byte for byte the file the page offers");

  const book = await workbook(attachment.content);
  assert.deepEqual(book.worksheets.map((page) => page.name), ["Summary", "Companies", "Matching roles"]);
  const cells = [];
  book.eachSheet((page) => page.eachRow((row) => row.eachCell((cell) => cells.push(cell))));
  assert.ok(cells.every((cell) => cell.formula === undefined), "no cell holds a formula");
  const texts = cells.map((cell) => (typeof cell.value === "object" && cell.value ? cell.value.text : cell.value)).filter((value) => typeof value === "string");
  for (const expected of ["Asha Rao", "Software Engineer, Payments", "Senior Software Engineer", "Groww", "Meesho", "Tayo does not promise interviews or offers."])
    assert.ok(texts.some((value) => value.includes(expected)), expected);

  const again = await (await sheet(idToken("builder"))).json();
  assert.equal(again.delivery, "limited");
  const quiet = await (await sheet(idToken("builder"), { ...ask, mail: false })).json();
  assert.equal(quiet.delivery, "skipped");
  await settle();
  assert.equal(inbox.length, before + 1, "one sheet letter");
  const built = logged.filter((line) => line.includes("Company sheet built"));
  assert.ok(built.length >= 3);
  assert.ok(built.every((line) => !line.includes("Asha") && !line.includes("Software Engineer") && !line.includes("React")), "the log holds counts only");
});

test("a sheet counts as a résumé, so that account is never reminded", async () => {
  process.env.RESUME_REMINDER_MINUTES = "0";
  const before = inbox.length;
  try {
    assert.equal((await session(idToken("sheet-first"))).status, 200);
    await letters(before + 1);
    assert.equal((await (await sheet(idToken("sheet-first"), { ...ask, mail: false })).json()).delivery, "skipped");
    assert.deepEqual(await (await scheduler("Bearer " + secret)).json(), { due: 0, sent: 0, failed: 0, skipped: 0, mail: true });
  } finally {
    delete process.env.RESUME_REMINDER_MINUTES;
  }
  await settle();
  assert.equal(inbox.length, before + 1, "only the welcome letter");
});

test("where mail is off the sheet is still built, and the page is told why nothing was sent", async () => {
  const saved = process.env.SMTP_PASS;
  delete process.env.SMTP_PASS;
  const before = inbox.length;
  try {
    const answer = await (await sheet(idToken("no-mail"))).json();
    assert.equal(answer.delivery, "off");
    assert.equal(Buffer.from(answer.file, "base64").subarray(0, 2).toString(), "PK");
  } finally {
    process.env.SMTP_PASS = saved;
  }
  await settle();
  assert.equal(inbox.length, before);
});

test("concurrent sheets read each employer board once and keep workbooks and mail account-specific", async t => {
  const before = inbox.length;
  const profiles = [
    { ...ask, name: "Taylor", target: "Software Engineer", mail: true },
    { ...ask, name: "Morgan", target: "Finance Analyst", mail: false },
  ];
  boardRequests = [];
  try {
    const answers = await Promise.all(profiles.map(async profile => {
      const response = await sheet(idToken(profile.name.toLowerCase()), profile);
      assert.equal(response.status, 200);
      return response.json();
    }));
    const unique = new Set(boardRequests);
    t.diagnostic(`${boardRequests.length} fixture requests to ${unique.size} distinct employer boards`);
    assert.ok(unique.size > 0, "at least the unavailable boards were read from the fixture");
    assert.equal(boardRequests.length, unique.size, "overlapping requests should fetch each board at most once");
    for (const [index, answer] of answers.entries()) {
      const profile = profiles[index];
      assert.equal(answer.numbers.target, profile.target);
      const book = await workbook(Buffer.from(answer.file, "base64"));
      assert.equal(book.getWorksheet("Summary").getCell("B4").text, profile.name);
      assert.equal(book.getWorksheet("Summary").getCell("B5").text, profile.target);
    }
    assert.deepEqual(answers.map(answer => answer.delivery), ["sent", "skipped"]);
    const [sent] = (await letters(before + 1)).slice(before);
    assert.deepEqual(recipients(sent), ["taylor@people.test"]);
    assert.ok(sent.mail.attachments[0].content.equals(Buffer.from(answers[0].file, "base64")));
  } finally {
    boardRequests = undefined;
  }
});
