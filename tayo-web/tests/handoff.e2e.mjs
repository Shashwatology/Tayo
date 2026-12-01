import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { chromium } from "playwright";

const origin = process.env.TAYO_TEST_URL || "http://localhost:3211";
const browser = await chromium.launch({
  executablePath: process.env.TAYO_CHROMIUM || undefined,
});
const roles = [
  "Outreach",
  "Research",
  "Résumé Design",
  "Scheduler",
  "Evidence Check",
];

async function snapshot(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((done) =>
      requestAnimationFrame(() => requestAnimationFrame(done)),
    );
  });
  const pixels = await page
    .locator(".hf-canvas")
    .evaluate((canvas) => canvas.toDataURL());
  return createHash("sha256").update(pixels).digest("hex");
}
async function seek(page, p) {
  await page.locator(".hf-story").evaluate((story, progress) => {
    const travel =
      story.getBoundingClientRect().height -
      document.documentElement.clientHeight;
    scrollTo(0, Math.round(travel * progress));
  }, p);
  await page.waitForFunction(
    (target) =>
      Math.abs(
        Number(document.querySelector(".hf-canvas").dataset.progress) - target,
      ) < 0.001,
    p,
  );
}

try {
  for (const [width, height, reduced] of [
    [1440, 900, false],
    [390, 844, false],
    [390, 844, true],
    [320, 568, true],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      reducedMotion: reduced ? "reduce" : "no-preference",
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    let releasePhoto;
    if (width === 1440) {
      const gate = new Promise((resolve) => {
        releasePhoto = resolve;
      });
      await page.route("**/handoff/plates/intake.webp", async (route) => {
        await gate;
        await route.continue();
      });
    }
    const response = await page.goto(origin + "/handoff", {
      waitUntil: "domcontentloaded",
    });
    if (releasePhoto) {
      assert(
        await page.locator(".hf-transport").isDisabled(),
        "Playback waits for the physical scene",
      );
      releasePhoto();
    }
    assert.equal(response.status(), 200);
    await page
      .locator('.hf-frame[data-ready="true"]:not([data-loading="true"])')
      .waitFor();
    assert.match(
      await page.getByRole("heading", { level: 1 }).innerText(),
      /Your first résumé/,
    );
    const nav = page.getByRole("navigation", { name: "Story chapters" });
    assert(await page.locator(".hf-transport").isEnabled());
    if (!reduced) {
      const transport = page.locator(".hf-transport");
      await transport.click();
      await page.waitForFunction(() => {
        const progress = Number(
          document.querySelector(".hf-canvas").dataset.progress,
        );
        return progress > 0.025 && progress < 0.18;
      });
      await transport.getByText("Pause story").click();
      const paused = await page.evaluate(() => scrollY);
      await page.waitForTimeout(160);
      assert.equal(await page.evaluate(() => scrollY), paused);
      await transport.click();
      await page.waitForFunction((y) => scrollY > y + 4, paused);
      await page.mouse.wheel(0, -85);
      await transport.getByText("Play the handoff").waitFor();
      await seek(page, 0);
      const hashes = new Map();
      for (const p of [
        0, 0.13, 0.28, 0.39, 0.53, 0.699, 0.732, 0.776, 0.85, 0.909, 0.947,
        0.969, 1,
      ]) {
        await seek(page, p);
        hashes.set(p, await snapshot(page));
        assert.equal(
          await page.locator(".hf-canvas").getAttribute("data-stamped"),
          String(p >= 0.965),
          "Ink transfers only at full stamp contact",
        );
        if (p === 0.39)
          assert.equal(
            await page.locator(".hf-canvas").getAttribute("data-paper"),
            "inside",
          );
      }
      assert.equal(new Set(hashes.values()).size, hashes.size);
      assert.equal(
        await page.locator(".hf-canvas").getAttribute("data-stamped"),
        "true",
      );
      for (const p of [0.969, 0.947, 0.909, 0.85, 0.776, 0.732, 0.699]) {
        await seek(page, p);
        assert.equal(
          await snapshot(page),
          hashes.get(p),
          "Desk pose rewinds to its exact frame at " + p,
        );
      }
      assert.equal(
        await page.locator(".hf-canvas").getAttribute("data-stamped"),
        "false",
      );
      await seek(page, 0);
      assert.equal(
        await snapshot(page),
        hashes.get(0),
        "Rewind restores the handoff registration",
      );
    } else {
      assert.equal(
        await page.locator(".hf-story").getAttribute("data-motion"),
        "reduced",
      );
      assert.equal(
        await page
          .locator(".hf-fold")
          .evaluate((el) => getComputedStyle(el).opacity),
        "0",
      );
      const transport = page.locator(".hf-transport");
      await transport.getByText("Next chapter").click();
      await page.waitForFunction(
        () =>
          document.querySelector(".hf-track [aria-current]")?.textContent ===
          "Inside Tayo",
      );
      await nav.getByRole("button", { name: "First draft" }).click();
    }
    await nav.getByRole("button", { name: "First draft" }).focus();
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(
      () =>
        document.querySelector(".hf-track [aria-current]")?.textContent ===
        "Inside Tayo",
    );
    await page.keyboard.press("End");
    await page.waitForFunction(
      () => document.querySelector(".hf-canvas")?.dataset.stamped === "true",
    );
    assert.match(
      await page.locator(".hf-eyebrow").first().textContent(),
      /fictional/i,
    );
    await page.keyboard.press("Home");
    if (width < 781) {
      const menu = page.getByRole("button", { name: "Open navigation" });
      await menu.click();
      await page
        .getByRole("navigation", { name: "Mobile navigation" })
        .waitFor();
      await page.keyboard.press("Escape");
      assert.equal(await menu.getAttribute("aria-expanded"), "false");
    }
    await nav.getByRole("button", { name: "The rewrite" }).click();
    await page.getByText("“Helped with reporting.”", { exact: true }).waitFor();
    await page
      .locator(".hf-revision dd")
      .filter({ hasText: "three campus help desks" })
      .waitFor();
    await page.getByRole("link", { name: "Inspect the résumé" }).click();
    await page.waitForURL("**/sample-resume");
    await page.goto(origin + "/studio?tab=agents");
    const head = page.getByRole("heading", { name: "Tayo Head" });
    await head.waitFor();
    const specialists = page.getByRole("list", {
      name: "Five specialist agents",
    });
    assert.equal(await specialists.getByRole("button").count(), 5);
    for (const role of roles) {
      const button = specialists.getByRole("button", {
        name: role,
        exact: true,
      });
      // Both boxes are read together: pressing a desk lower down scrolls a short screen.
      const parent = await head.boundingBox();
      const bounds = await button.boundingBox();
      assert(
        bounds.y >= parent.y + parent.height,
        "Specialist appears below the Head",
      );
      assert(bounds.x >= 0 && bounds.x + bounds.width <= width + 1);
      await button.click();
      assert.equal(await button.getAttribute("aria-pressed"), "true");
    }
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    assert.deepEqual(errors, []);
    await page.close();
    console.log("Handoff and agent desk passed at", width, "px");
  }
} finally {
  await browser.close();
}
