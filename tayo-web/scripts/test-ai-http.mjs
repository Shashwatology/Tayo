// Drives the three Studio AI routes in the production bundle against a local
// stand-in for the Anthropic API. It needs no key and reaches no outside service.
// The daily count of requests per account is kept in the server process, not Firestore.
// Run `npm run build`, then `node --test scripts/test-ai-http.mjs`.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import next from "next";
import { readStream } from "../src/lib/ai/wire.ts";

const web = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const projectId = "demo-tayo-ai-test";
const resume =
  "Built a React and TypeScript service for curriculum teams.\nUsed SQL to reconcile payroll reports for 40 schools.";
const letter =
  "Hello,\n\nI’m applying for the Software Engineer role at Example Co. I built a React and TypeScript service for curriculum teams.\n\nThank you,\nTest Candidate";
const tailored = {
  summary: "Engineer with React, TypeScript and SQL experience.",
  bullets: [
    {
      text: "Built a React and TypeScript service used by curriculum teams",
      sources: ["Built a React and TypeScript service for curriculum teams."],
    },
    {
      text: "Led a team of 12 engineers",
      sources: ["Managed a team of 12 engineers across two offices."],
    },
  ],
  gaps: ["Python"],
};
const seen = [];
const logged = [];
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
// Far more than the tests that are not about the limit send as one account in a day.
const roomy = "200";
const part = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
// The Admin SDK accepts unsigned tokens only when it is pointed at an emulator.
function tokenFor(uid) {
  const now = Math.floor(Date.now() / 1000);
  return (
    part({ alg: "none", typ: "JWT" }) +
    "." +
    part({
      iss: "https://securetoken.google.com/" + projectId,
      aud: projectId,
      auth_time: now,
      user_id: uid,
      sub: uid,
      iat: now,
      exp: now + 3600,
      firebase: { identities: {}, sign_in_provider: "google.com" },
    }) +
    "."
  );
}
const as = (uid) => ({ Authorization: "Bearer " + tokenFor(uid) });
let mode = "ok";
let upstream;
let nextApp;
let server;
let origin;
let token;
let consoles;

function answer(req, res, body) {
  const entry = { headers: req.headers, body, cancelled: false, done: false };
  seen.push(entry);
  res.on("close", () => (entry.cancelled = !entry.done));
  const fail = (status, type) => {
    res.writeHead(status, {
      "content-type": "application/json",
      "retry-after-ms": "10",
    });
    res.end(
      JSON.stringify({ type: "error", error: { type, message: "UPSTREAM-DETAIL" } }),
    );
  };
  if (mode === "limit") return fail(429, "rate_limit_error");
  if (mode === "key") return fail(401, "authentication_error");
  if (mode === "overload") return fail(529, "overloaded_error");
  if (mode === "invalid") return fail(400, "invalid_request_error");
  if (mode === "reset") return req.socket.destroy();
  const send = (event, data) =>
    res.write("event: " + event + "\ndata: " + JSON.stringify(data) + "\n\n");
  const text = (value) =>
    send("content_block_delta", {
      type: "content_block_delta",
      index: 1,
      delta: { type: "text_delta", text: value },
    });
  const stop = (stop_reason) => {
    entry.done = true;
    send("content_block_stop", { type: "content_block_stop", index: 1 });
    send("message_delta", {
      type: "message_delta",
      delta: { stop_reason, stop_sequence: null },
      usage: { output_tokens: 300 },
    });
    send("message_stop", { type: "message_stop" });
    res.end();
  };
  res.writeHead(200, { "content-type": "text/event-stream" });
  send("message_start", {
    type: "message_start",
    message: {
      id: "msg_local",
      type: "message",
      role: "assistant",
      model: "claude-opus-5-5",
      content: [],
      stop_reason: null,
      stop_sequence: null,
      usage: {
        input_tokens: 1200,
        output_tokens: 1,
        cache_creation_input_tokens: 0,
        cache_read_input_tokens: 1100,
      },
    },
  });
  send("content_block_start", {
    type: "content_block_start",
    index: 0,
    content_block: { type: "thinking", thinking: "", signature: "" },
  });
  send("content_block_stop", { type: "content_block_stop", index: 0 });
  send("content_block_start", {
    type: "content_block_start",
    index: 1,
    content_block: { type: "text", text: "" },
  });
  const reply = body.output_config?.format ? JSON.stringify(tailored) : letter;
  (async () => {
    if (mode === "refuse" || mode === "cut") {
      text(reply.slice(0, 30));
      await sleep(40);
      return stop(mode === "cut" ? "max_tokens" : "refusal");
    }
    if (mode === "broken") {
      text(reply.slice(0, 30));
      await sleep(40);
      send("error", {
        type: "error",
        error: { type: "overloaded_error", message: "UPSTREAM-DETAIL" },
      });
      entry.done = true;
      return res.end();
    }
    for (let at = 0; at < reply.length && !res.destroyed; at += 20) {
      text(reply.slice(at, at + 20));
      await sleep(mode === "slow" ? 200 : 25);
    }
    if (!res.destroyed) stop("end_turn");
  })();
}

const brief = (extra = {}) => ({
  resume,
  job: {
    role: "Software Engineer",
    company: "Example Co",
    location: "Bengaluru",
    description: "Build React, TypeScript and Python systems.",
  },
  ...extra,
});
const call = (route, body, headers = { Authorization: "Bearer " + token }, signal) =>
  fetch(origin + "/api/studio/ai/" + route, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
    signal,
  });
async function refused(response, status, code) {
  const data = await response.json();
  assert.equal(response.status, status, JSON.stringify(data));
  if (code) assert.equal(data.code, code);
  assert.equal(typeof data.error, "string");
  assert.ok(!JSON.stringify(data).includes("UPSTREAM-DETAIL"));
  return data.error;
}

before(async () => {
  assert.ok(
    existsSync(join(web, ".next", "BUILD_ID")),
    "Build the Next.js app before running HTTP tests.",
  );
  upstream = createServer((req, res) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      const body = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
      if (req.url.includes("accounts:lookup")) {
        // Whichever account is asked about exists, so a test can sign in as one of its own.
        res.writeHead(200, { "content-type": "application/json" });
        return res.end(
          JSON.stringify({
            users: (body.localId || []).map((localId) => ({ localId })),
          }),
        );
      }
      if (!req.url.startsWith("/v1/messages")) return res.writeHead(404).end();
      answer(req, res, body);
    });
  });
  await new Promise((done) => upstream.listen(0, "127.0.0.1", done));
  const host = "127.0.0.1:" + upstream.address().port;
  Object.assign(process.env, {
    ANTHROPIC_API_KEY: "local-stand-in-key",
    ANTHROPIC_BASE_URL: "http://" + host,
    FIREBASE_AUTH_EMULATOR_HOST: host,
    FIREBASE_PROJECT_ID: projectId,
    K_SERVICE: "local-ai-test",
    // The count lives in this process. On Vercel that setting is ignored, so the marker is removed.
    TAYO_ACCOUNT_BOOK: "memory",
    TAYO_AI_DAILY_LIMIT: roomy,
  });
  delete process.env.ANTHROPIC_AUTH_TOKEN;
  delete process.env.VERCEL;
  token = tokenFor("tester");
  consoles = { info: console.info, error: console.error };
  for (const level of ["info", "error"])
    console[level] = (...args) =>
      logged.push(args.map((arg) => JSON.stringify(arg)).join(" "));
  nextApp = next({ dir: web, dev: false, hostname: "127.0.0.1" });
  await nextApp.prepare();
  server = createServer(nextApp.getRequestHandler());
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  origin = "http://127.0.0.1:" + server.address().port;
}, { timeout: 180000 });

after(async () => {
  Object.assign(console, consoles);
  for (const item of [server, upstream]) {
    item?.closeAllConnections();
    await new Promise((done) => (item ? item.close(done) : done()));
  }
  await nextApp?.close();
});

test("signed-out, malformed and oversize requests stop before Claude", async () => {
  await refused(await call("draft", brief({ kind: "cover" }), {}), 401);
  await refused(
    await call("prep", brief(), { Authorization: "Bearer not-a-token" }),
    401,
  );
  await refused(
    await call("draft", brief({ kind: "poem" })),
    400,
    "invalid_request",
  );
  await refused(
    await call("tailor", { ...brief(), resume: "" }),
    400,
    "invalid_request",
  );
  await refused(
    await call("tailor", JSON.stringify({ resume: "r".repeat(300000) })),
    413,
    "invalid_request",
  );
  assert.equal(seen.length, 0);
});

test("a letter streams, and Claude receives the cached prompt before the résumé and job", async () => {
  const response = await call(
    "draft",
    brief({ kind: "cover", name: "Test Candidate" }),
  );
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /application\/x-ndjson/);
  assert.match(response.headers.get("cache-control"), /no-store/);
  const updates = [];
  assert.deepEqual(
    await readStream(response.body, (text) => updates.push(text.length)),
    { text: letter, truncated: false },
  );
  assert.ok(updates.length >= 3, updates.length + " updates");
  const { headers, body } = seen.at(-1);
  assert.equal(headers.authorization, "Bearer local-stand-in-key");
  assert.match(headers["anthropic-beta"], /server-side-fallback-2026-07-01/);
  assert.equal(body.model, "claude-opus-5-5");
  assert.equal(body.stream, true);
  assert.equal(body.fallbacks, "default");
  assert.deepEqual(body.thinking, { type: "adaptive" });
  assert.deepEqual(body.output_config, { effort: "medium" });
  assert.equal(body.system.length, 1);
  assert.deepEqual(body.system[0].cache_control, { type: "ephemeral" });
  assert.match(body.system[0].text, /Use only facts that appear in the résumé/);
  const [source, posting, task] = body.messages[0].content;
  assert.equal(source.text, "<resume>\n" + resume + "\n</resume>");
  assert.deepEqual(source.cache_control, { type: "ephemeral" });
  assert.match(posting.text, /^<job>\nRole: Software Engineer\nCompany: Example Co/);
  assert.equal(task.text, "Task: cover_letter\nCandidate name: Test Candidate");
  const guide = await call("prep", brief());
  assert.equal((await readStream(guide.body, () => {})).text, letter);
  assert.equal(seen.at(-1).body.messages[0].content[2].text, "Task: interview_guide");
  assert.deepEqual(seen.at(-1).body.system, body.system);
});

test("tailoring returns only bullets whose quoted source is in the résumé", async () => {
  const response = await call("tailor", brief());
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), {
    summary: tailored.summary,
    bullets: [tailored.bullets[0]],
    gaps: ["Python"],
    dropped: 1,
  });
  const { format } = seen.at(-1).body.output_config;
  assert.equal(format.type, "json_schema");
  assert.deepEqual(format.schema.properties.bullets.items.required, [
    "text",
    "sources",
  ]);
});

test("refusals, cut-offs and broken streams never pass as finished work", async (t) => {
  t.after(() => (mode = "ok"));
  mode = "refuse";
  const partial = [];
  await assert.rejects(
    readStream(
      (await call("draft", brief({ kind: "referral" }))).body,
      (text) => partial.push(text),
    ),
    /Claude declined to write this one/,
  );
  assert.equal(partial.at(-1), letter.slice(0, 30));
  await refused(await call("tailor", brief()), 422, "claude_refused");
  mode = "cut";
  assert.deepEqual(
    await readStream(
      (await call("draft", brief({ kind: "follow-up" }))).body,
      () => {},
    ),
    { text: letter.slice(0, 30), truncated: true },
  );
  await refused(await call("tailor", brief()), 502, "claude_truncated");
  mode = "broken";
  await assert.rejects(
    readStream((await call("prep", brief())).body, () => {}),
    /Claude is having trouble right now/,
  );
});

test("Claude API failures become plain answers without upstream detail", async (t) => {
  t.after(() => (mode = "ok"));
  for (const [state, status, code] of [
    ["limit", 429, "claude_rate_limited"],
    ["key", 503, "claude_unavailable"],
    ["overload", 503, "claude_overloaded"],
    ["invalid", 502, "claude_rejected"],
    ["reset", 502, "claude_unreachable"],
  ]) {
    mode = state;
    await refused(await call("draft", brief({ kind: "cover" })), status, code);
    await refused(await call("tailor", brief()), status, code);
  }
});

test("stopping in the browser cancels the request to Claude", async (t) => {
  t.after(() => (mode = "ok"));
  mode = "slow";
  const controller = new AbortController();
  const response = await call(
    "draft",
    brief({ kind: "cover" }),
    undefined,
    controller.signal,
  );
  const reader = response.body.getReader();
  await reader.read();
  const entry = seen.at(-1);
  controller.abort();
  for (let tries = 0; tries < 50 && !entry.cancelled; tries++) await sleep(100);
  assert.ok(entry.cancelled);
});

const finished = async (response) => {
  assert.equal(response.status, 200);
  await response.arrayBuffer();
};

test("an account's requests are counted across the three routes, and the one past the limit never reaches Claude", async (t) => {
  t.after(() => (process.env.TAYO_AI_DAILY_LIMIT = roomy));
  process.env.TAYO_AI_DAILY_LIMIT = "3";
  const capped = as("capped");
  const start = seen.length;
  await finished(await call("draft", brief({ kind: "cover" }), capped));
  await finished(await call("prep", brief(), capped));
  await finished(await call("tailor", brief(), capped));
  assert.equal(seen.length, start + 3);
  for (const [route, body] of [
    ["draft", brief({ kind: "referral" })],
    ["prep", brief()],
    ["tailor", brief()],
  ]) {
    const response = await call(route, body, capped);
    const wait = Number(response.headers.get("retry-after"));
    assert.ok(Number.isInteger(wait) && wait >= 1 && wait <= 86400, "Retry-After " + wait);
    assert.match(response.headers.get("cache-control"), /no-store/);
    assert.equal(
      await refused(response, 429, "daily_limit"),
      "You have used today’s 3 Claude requests. The count starts again at midnight UTC (5:30 am IST).",
    );
  }
  assert.equal(seen.length, start + 3, "nothing more was sent to Claude");
  // Another account has its own three.
  await finished(await call("tailor", brief(), as("neighbour")));
  assert.equal(seen.length, start + 4);
});

test("only a request that would reach Claude is counted, and it stays counted when Claude fails", async (t) => {
  t.after(() => {
    mode = "ok";
    process.env.TAYO_AI_DAILY_LIMIT = roomy;
  });
  process.env.TAYO_AI_DAILY_LIMIT = "1";
  const one = as("one-a-day");
  await refused(await call("draft", brief({ kind: "poem" }), one), 400, "invalid_request");
  await refused(await call("tailor", { ...brief(), resume: "" }, one), 400, "invalid_request");
  mode = "overload";
  await refused(await call("draft", brief({ kind: "cover" }), one), 503, "claude_overloaded");
  mode = "ok";
  const start = seen.length;
  await refused(await call("draft", brief({ kind: "cover" }), one), 429, "daily_limit");
  assert.equal(seen.length, start);
});

test("requests sent together cannot take more places than the account has left", async (t) => {
  t.after(() => (process.env.TAYO_AI_DAILY_LIMIT = roomy));
  process.env.TAYO_AI_DAILY_LIMIT = "2";
  const start = seen.length;
  const replies = await Promise.all(
    Array.from({ length: 6 }, () => call("tailor", brief(), as("in-a-hurry"))),
  );
  await Promise.all(replies.map((reply) => reply.arrayBuffer()));
  assert.deepEqual(
    replies.map((reply) => reply.status).sort(),
    [200, 200, 429, 429, 429, 429],
  );
  assert.equal(seen.length, start + 2);
});

test("a limit that cannot be read means the standard 30 a day, not no limit", async (t) => {
  t.after(() => (process.env.TAYO_AI_DAILY_LIMIT = roomy));
  process.env.TAYO_AI_DAILY_LIMIT = "unlimited";
  const replies = await Promise.all(
    Array.from({ length: 31 }, () => call("tailor", brief(), as("thirty-a-day"))),
  );
  await Promise.all(replies.map((reply) => reply.arrayBuffer()));
  const statuses = replies.map((reply) => reply.status);
  assert.equal(statuses.filter((status) => status === 200).length, 30);
  assert.equal(statuses.filter((status) => status === 429).length, 1);
});

test("a limit of 0 switches Claude off for everyone, signed in or not", async (t) => {
  t.after(() => (process.env.TAYO_AI_DAILY_LIMIT = roomy));
  process.env.TAYO_AI_DAILY_LIMIT = "0";
  const start = seen.length;
  for (const headers of [undefined, {}])
    for (const route of ["draft", "prep", "tailor"])
      await refused(
        await call(route, brief({ kind: "cover" }), headers),
        501,
        "claude_not_configured",
      );
  assert.equal(seen.length, start);
});

test("server logs carry counts and codes, never résumé, job, draft, key or account", async () => {
  const lines = logged.join("\n");
  assert.match(lines, /Claude request finished/);
  assert.match(lines, /Claude request failed/);
  assert.match(lines, /"cacheRead":1100/);
  assert.match(lines, /Claude daily limit reached.*"limit":3/);
  for (const text of [
    "curriculum teams",
    "payroll",
    "Build React",
    "Test Candidate",
    "Hello,",
    "UPSTREAM-DETAIL",
    "local-stand-in-key",
    "capped",
    "one-a-day",
    "in-a-hurry",
  ])
    assert.ok(!lines.includes(text), text);
});
