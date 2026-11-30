import test from "node:test";
import assert from "node:assert/strict";
import {
  claim,
  countRequest,
  dailyLimit,
  dailyLimits,
  memoryUsage,
  secondsToNextDay,
  utcDay,
  within,
} from "../src/lib/ai/quota.ts";
import {
  countOrRefuse,
  countUnavailable,
  failure,
  limitReached,
} from "../src/lib/ai/tasks.ts";
import { refusalMessage } from "../src/lib/ai/wire.ts";

const noon = Date.parse("2026-11-30T12:00:00Z");
const lastMoment = Date.parse("2026-11-30T23:59:59.999Z");
const nextDay = Date.parse("2026-12-01T00:00:00Z");
const limit = (value) => dailyLimit({ TAYO_AI_DAILY_LIMIT: value });

test("the limit is 30 unless the deployment sets a whole number, and a slip never reads as no limit", () => {
  assert.equal(dailyLimits.standard, 30);
  assert.equal(dailyLimit({}), 30);
  for (const bad of [
    "",
    "   ",
    "soon",
    "unlimited",
    "-1",
    "-5",
    "+30",
    "12.5",
    "1e3",
    "0x10",
    "NaN",
    "Infinity",
    "30 a day",
    "3O",
    "٣٠",
  ])
    assert.equal(limit(bad), 30, JSON.stringify(bad));
  assert.equal(limit("1"), 1);
  assert.equal(limit(" 45 "), 45);
  assert.equal(limit("007"), 7);
});

test("a very large limit is held to 500, and 0 is kept as the off switch", () => {
  assert.equal(dailyLimits.most, 500);
  assert.equal(limit("500"), 500);
  for (const large of ["501", "30000", "9".repeat(400)])
    assert.equal(limit(large), 500, large.slice(0, 12));
  assert.equal(limit("0"), 0);
  assert.equal(limit("00"), 0);
});

test("the day is the UTC date, wherever the person is", () => {
  assert.equal(utcDay(noon), "2026-11-30");
  assert.equal(utcDay(lastMoment), "2026-11-30");
  assert.equal(utcDay(nextDay), "2026-12-01");
  // Four in the morning in India is still the evening before in UTC.
  assert.equal(utcDay(Date.parse("2026-12-01T04:00:00+05:30")), "2026-11-30");
  assert.equal(utcDay(Date.parse("2026-12-01T05:30:00+05:30")), "2026-12-01");
});

test("Retry-After counts whole seconds to the next UTC midnight and is never zero", () => {
  assert.equal(secondsToNextDay(noon), 43200);
  assert.equal(secondsToNextDay(nextDay), 86400);
  assert.equal(secondsToNextDay(lastMoment), 1);
  assert.equal(secondsToNextDay(Date.parse("2026-11-30T23:59:58.500Z")), 2);
});

test("an account under the limit is counted up one request at a time", async () => {
  const book = memoryUsage();
  for (let request = 1; request <= 3; request++)
    assert.deepEqual(await claim(book, "u1", 3, noon + request), {
      allowed: true,
      used: request,
    });
  assert.deepEqual(book.entries.get("u1"), { day: "2026-11-30", count: 3 });
});

test("at the limit the next request is refused and the count stays where it was", async () => {
  const book = memoryUsage();
  for (let request = 0; request < 30; request++)
    assert.equal((await claim(book, "u1", 30, noon)).allowed, true);
  for (const later of [noon, noon + 60_000, lastMoment])
    assert.deepEqual(await claim(book, "u1", 30, later), {
      allowed: false,
      used: 30,
    });
  assert.deepEqual(book.entries.get("u1"), { day: "2026-11-30", count: 30 });
  // A refusal writes nothing at all.
  assert.deepEqual(countRequest({ day: "2026-11-30", count: 30 }, 30, noon), {
    result: { allowed: false, used: 30 },
  });
});

test("the count starts again at midnight UTC", async () => {
  const book = memoryUsage();
  assert.equal((await claim(book, "u1", 1, lastMoment)).allowed, true);
  assert.equal((await claim(book, "u1", 1, lastMoment)).allowed, false);
  assert.deepEqual(await claim(book, "u1", 1, nextDay), {
    allowed: true,
    used: 1,
  });
  assert.deepEqual(book.entries.get("u1"), { day: "2026-12-01", count: 1 });
  assert.equal((await claim(book, "u1", 1, nextDay + 1)).allowed, false);
});

test("each account has its own count", async () => {
  const book = memoryUsage();
  assert.equal((await claim(book, "u1", 1, noon)).allowed, true);
  assert.equal((await claim(book, "u1", 1, noon)).allowed, false);
  assert.deepEqual(await claim(book, "u2", 1, noon), {
    allowed: true,
    used: 1,
  });
  assert.equal((await claim(book, "u1", 1, noon)).allowed, false);
  assert.equal(book.entries.size, 2);
});

test("requests arriving together cannot take more places than are left", async () => {
  const book = memoryUsage();
  await claim(book, "u1", 3, noon);
  const results = await Promise.all(
    Array.from({ length: 10 }, () => claim(book, "u1", 3, noon)),
  );
  assert.equal(results.filter((result) => result.allowed).length, 2);
  assert.equal(book.entries.get("u1").count, 3);
});

test("a limit changed during the day applies to the count already made", async () => {
  const book = memoryUsage();
  for (let request = 0; request < 5; request++) await claim(book, "u1", 30, noon);
  assert.deepEqual(await claim(book, "u1", 3, noon), {
    allowed: false,
    used: 5,
  });
  assert.equal(book.entries.get("u1").count, 5);
  assert.equal((await claim(book, "u1", 6, noon)).allowed, true);
  assert.equal((await claim(book, "u1", 6, noon)).allowed, false);
});

test("a damaged stored count is read as none, never as room without end", async () => {
  for (const count of [Number.NaN, -4, 0]) {
    const book = memoryUsage();
    book.entries.set("u1", { day: "2026-11-30", count });
    assert.deepEqual(await claim(book, "u1", 2, noon), {
      allowed: true,
      used: 1,
    });
    assert.equal((await claim(book, "u1", 2, noon)).allowed, true);
    assert.equal((await claim(book, "u1", 2, noon)).allowed, false, String(count));
  }
  const full = memoryUsage();
  full.entries.set("u1", { day: "2026-11-30", count: Number.POSITIVE_INFINITY });
  assert.equal((await claim(full, "u1", 500, noon)).allowed, false);
});

test("a count that cannot be reached is an error for the caller, not a yes", async () => {
  const down = {
    update: async () => {
      throw Object.assign(new Error("store detail"), { code: 14 });
    },
  };
  await assert.rejects(claim(down, "u1", 30, noon), (error) => error.code === 14);
  const hanging = { update: () => new Promise(() => {}) };
  await assert.rejects(
    within(20, claim(hanging, "u1", 30, noon)),
    (error) => error.code === "timeout",
  );
});

test("the wait for the count is bounded and passes on what the store said", async () => {
  assert.equal(await within(1000, Promise.resolve("counted")), "counted");
  await assert.rejects(
    within(1000, Promise.reject(new Error("refused"))),
    /refused/,
  );
  const unhandled = [];
  const note = (reason) => unhandled.push(reason);
  process.on("unhandledRejection", note);
  try {
    // The store answers with an error after the wait is over. Nobody is left to hear it.
    const late = new Promise((_, reject) => setTimeout(() => reject(new Error("late")), 40));
    await assert.rejects(within(10, late), (error) => error.code === "timeout");
    await new Promise((done) => setTimeout(done, 80));
  } finally {
    process.off("unhandledRejection", note);
  }
  assert.deepEqual(unhandled, []);
});

test("over the limit the route answers 429 with a plain message and when to come back", async () => {
  const reply = limitReached(30, 43200);
  assert.equal(reply.status, 429);
  assert.equal(reply.headers.get("retry-after"), "43200");
  assert.equal(reply.headers.get("cache-control"), "no-store");
  assert.deepEqual(await reply.json(), {
    error:
      "You have used today’s 30 Claude requests. The count starts again at midnight UTC (5:30 am IST).",
    code: "daily_limit",
  });
  assert.match((await limitReached(1, 1).json()).error, /today’s 1 Claude request\. /);
});

test("when the count cannot be checked the route answers 503 and says nothing was sent", async () => {
  const reply = countUnavailable();
  assert.equal(reply.status, 503);
  assert.equal(reply.headers.get("cache-control"), "no-store");
  assert.equal(reply.headers.get("retry-after"), null);
  assert.deepEqual(await reply.json(), {
    error:
      "Tayo could not check today’s Claude count, so nothing was sent to Claude. Try again shortly.",
    code: "usage_unavailable",
  });
  // An extra header is added to a failure, and none of them can make it cacheable.
  const extra = failure(418, "code", "message", {
    "Retry-After": "5",
    "Cache-Control": "public",
  });
  assert.equal(extra.headers.get("retry-after"), "5");
  assert.equal(extra.headers.get("cache-control"), "no-store");
});

test("the page shows the route's own sentence for the limit, and a general line for anything unreadable", async () => {
  assert.equal(
    await refusalMessage(limitReached(30, 60)),
    "You have used today’s 30 Claude requests. The count starts again at midnight UTC (5:30 am IST).",
  );
  assert.match(
    await refusalMessage(countUnavailable()),
    /^Tayo could not check today’s Claude count/,
  );
  for (const odd of [
    new Response("<html>429 Too Many Requests</html>", { status: 429 }),
    Response.json({ error: 42 }, { status: 500 }),
    Response.json({ error: "" }, { status: 500 }),
    Response.json(null, { status: 500 }),
  ])
    assert.equal(await refusalMessage(odd), "Claude could not be reached.");
});

test("a request goes on to Claude only on a yes: a used-up day is refused, and so is a count that fails", async () => {
  const book = memoryUsage();
  const take = () => claim(book, "u1", 1, noon);
  assert.equal(await countOrRefuse(take, 1, 60), null);
  const full = await countOrRefuse(take, 1, 60);
  assert.equal(full.status, 429);
  assert.equal(full.headers.get("retry-after"), "60");
  assert.equal((await full.json()).code, "daily_limit");

  const reported = [];
  const down = await countOrRefuse(
    async () => {
      throw Object.assign(new Error("store detail u1"), { code: 14 });
    },
    30,
    60,
    (error) => reported.push(error.code),
  );
  assert.equal(down.status, 503);
  const answer = await down.json();
  assert.equal(answer.code, "usage_unavailable");
  assert.ok(!JSON.stringify(answer).includes("store detail"));
  assert.deepEqual(reported, [14]);

  // A store that never answers is refused once the wait is over, and so is one that throws at once.
  const hanging = { update: () => new Promise(() => {}) };
  const late = await countOrRefuse(
    () => within(20, claim(hanging, "u1", 30, noon)),
    30,
    60,
    (error) => reported.push(error.code),
  );
  assert.equal(late.status, 503);
  assert.deepEqual(reported, [14, "timeout"]);
  const broken = await countOrRefuse(
    () => {
      throw new Error("no store");
    },
    30,
    60,
  );
  assert.equal(broken.status, 503);
});
