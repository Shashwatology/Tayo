import { chromium } from "playwright";
import assert from "node:assert/strict";

const url = process.env.TAYO_TEST_URL || "http://localhost:3211";
const browser = await chromium.launch({
  executablePath: process.env.TAYO_CHROMIUM || undefined,
});
try {
  for (const width of [1440, 390, 320]) {
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      reducedMotion: "reduce",
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const response = await page.goto(url, { waitUntil: "networkidle" });
    assert.equal(response.status(), 200);
    assert.equal(
      await page
        .getByRole("heading", { level: 1 })
        .innerText()
        .then((text) => text.replace(/\s+/g, " ")),
      "Your next move.",
    );
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    const studio = page.getByRole("link", { name: "Start your workspace" });
    assert.equal(await studio.getAttribute("href"), "/studio");
    if (width < 761) {
      const menu = page.getByRole("button", { name: "Open navigation" });
      await menu.click();
      assert(
        await page
          .getByRole("navigation", { name: "Mobile navigation" })
          .isVisible(),
      );
      await page.keyboard.press("Escape");
      assert.equal(await menu.getAttribute("aria-expanded"), "false");
    } else {
      const tabs = page.getByRole("tablist", { name: "Application stages" });
      const start = tabs.getByRole("tab", { name: "Career map" });
      await start.focus();
      await start.press("ArrowRight");
      assert.equal(
        await tabs
          .getByRole("tab", { name: "Application" })
          .getAttribute("aria-selected"),
        "true",
      );
      await tabs.getByRole("tab", { name: "Interview", exact: true }).click();
      assert(
        await page
          .getByRole("heading", { name: "Technical interview" })
          .isVisible(),
      );
      await page.getByRole("button", { name: "Watch film" }).click();
      const dialog = page.getByRole("dialog", { name: "Inside Tayo" });
      assert(await dialog.isVisible());
      const video = page.locator("dialog video");
      await video.evaluate(async (media) => {
        await media.play();
      });
      await page.waitForFunction(
        () => document.querySelector("video")?.currentTime > 0.1,
      );
      assert.equal(await video.evaluate((media) => media.duration), 16);
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden" });
      await page.waitForFunction(() => document.querySelector("dialog video")?.paused);
    }
    assert.deepEqual(errors, []);
    await page.close();
    console.log("Homepage passed at", width, "px");
  }
} finally {
  await browser.close();
}
