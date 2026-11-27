import { chromium } from "playwright";
import assert from "node:assert/strict";

const url = process.env.TAYO_TEST_URL || "http://localhost:3211";
const browser = await chromium.launch({
  executablePath: process.env.TAYO_CHROMIUM || undefined,
});
const agentNames = [
  "Research agent",
  "Résumé agent",
  "Outreach agent",
  "Scheduler agent",
  "Interview prep agent",
];
const noOverflow = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

try {
  // Reading-order version: what reduced motion, no JavaScript and very short screens get.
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
      "Your résumé has a long way to travel.",
    );
    assert.equal(await noOverflow(page), true);
    const story = page.locator("#main-content");
    assert.equal(await story.getAttribute("data-live"), null);
    const studio = page.getByRole("link", { name: "Start with your résumé" });
    assert.equal(await studio.getAttribute("href"), "/studio");
    assert.equal(
      await page.getByRole("link", { name: "Tayo home" }).first().innerText(),
      "Tayo.",
    );

    // The whole story is readable without scrolling through an animation.
    assert(
      await story.getByRole("heading", { name: /travel alone/ }).isVisible(),
    );
    for (const name of agentNames)
      assert(
        await story
          .getByText(name, { exact: true })
          .filter({ visible: true })
          .first()
          .isVisible(),
      );
    assert(
      await story.getByRole("heading", { name: "Someone picks it up." }).isVisible(),
    );
    assert(await story.getByRole("heading", { name: "Selected." }).isVisible());
    assert(
      await story
        .getByText("Tayo does not promise interviews or offers.")
        .filter({ visible: true })
        .isVisible(),
    );
    // Nothing below the story is held back waiting for an animation.
    assert.equal(await page.locator("#top").getAttribute("data-fx"), null);

    // Each agent says what works today.
    const detail = page.locator("#agents");
    assert.equal((await detail.getByRole("listitem").count()) >= 5, true);
    for (const name of agentNames)
      assert(await detail.getByRole("heading", { name }).isVisible());
    assert(await detail.getByText("Every email needs your click.").isVisible());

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
      await page.waitForFunction(
        () => document.querySelector("dialog video")?.paused,
      );
    }
    assert.deepEqual(errors, []);
    await page.close();
    console.log("Homepage (reading order) passed at", width, "px");
  }

  // Pinned story: scroll forwards and backwards through every moment.
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ]) {
    const page = await browser.newPage({ viewport: { width, height } });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(url, { waitUntil: "networkidle" });
    const story = page.locator("#main-content");
    const stage = story.locator('[data-j="stage"]');
    await page.waitForFunction(
      () => document.querySelector("#main-content")?.dataset.phase === "hold",
    );
    assert.equal(await story.getAttribute("data-live"), "true");
    assert.equal(await noOverflow(page), true);

    const goTo = async (progress, phase) => {
      await page.evaluate((p) => {
        const track = document.querySelector('[data-j="track"]');
        const stageNode = document.querySelector('[data-j="stage"]');
        const sticky = parseFloat(getComputedStyle(stageNode).top) || 0;
        window.scrollTo(
          0,
          scrollY +
            track.getBoundingClientRect().top -
            sticky +
            p * (track.offsetHeight - stageNode.offsetHeight),
        );
      }, progress);
      // The engine eases towards the scroll position: wait until it has arrived.
      await page.waitForFunction(
        ([expected, p]) => {
          const bar = document.querySelector('[data-j="progress"]');
          const at = parseFloat(bar.style.transform.replace("scaleX(", ""));
          return (
            Math.abs(at - p) < 0.002 &&
            document.querySelector("#main-content").dataset.phase === expected
          );
        },
        [phase, progress],
      );
    };
    const state = (name, index) =>
      stage.locator('[data-j="' + name + '"]').nth(index).getAttribute("data-state");
    const sheetValue = (name) =>
      stage
        .locator('[data-j="sheet"]')
        .evaluate((node, key) => Number(node.style.getPropertyValue(key)), name);
    const shown = (chapter) =>
      stage.locator('[data-ch="' + chapter + '"]').getAttribute("data-on");
    // How far a cut-out arm has turned about its joint, in degrees.
    const turned = (name) =>
      stage.locator('[data-j="' + name + '"]').evaluate((node) => {
        const found = /rotate\((-?[\d.]+)deg\)/.exec(node.style.transform);
        return found ? Number(found[1]) : NaN;
      });
    // Joints ease into place: wait until the angle is above, below or within a value.
    const settles = (name, how, value) =>
      page.waitForFunction(
        ([selector, mode, limit]) => {
          const node = document.querySelector(selector);
          const found = /rotate\((-?[\d.]+)deg\)/.exec(node?.style.transform ?? "");
          if (!found) return false;
          const angle = Number(found[1]);
          if (mode === "above") return angle > limit;
          if (mode === "below") return angle < limit;
          return Math.abs(angle) < limit;
        },
        ['[data-j="' + name + '"]', how, value],
      );

    // The student holds the page he started with.
    assert.equal(await sheetValue("--wipe"), 0);
    assert.equal(await sheetValue("--stamp"), 0);
    assert.equal(await shown("hero"), "");

    // His arm is a moving part, at rest while he holds the page out.
    await page.waitForFunction(() =>
      document.querySelector('[data-j="limbs-boy"]')?.hasAttribute("data-on"),
    );
    assert(Math.abs(await turned("arm-student")) < 4);

    // He is not a picture: a click gets a small gesture and a thought.
    const thought = stage.locator('[data-j="say-boy"]');
    assert.equal(await thought.getAttribute("data-on"), null);
    await stage
      .locator('[data-j="puppet-boy"]')
      .click({ position: { x: 20, y: 20 } });
    await page.waitForFunction(
      () => document.querySelector('[data-j="say-boy"]')?.hasAttribute("data-on"),
    );
    assert((await thought.innerText()).length > 5);

    // On the agents' wall the five light in order and leave their work beside the page.
    await goTo(0.3, "agents");
    // By now he has let go and lowered his arm.
    await settles("arm-student", "above", 25);
    assert.equal(await shown("agents"), "");
    assert.equal(await state("agent", 0), "active");
    assert.equal(await state("agent", 4), "idle");
    assert.equal(await state("art", 0), "on");
    assert.equal(await state("art", 3), "idle");
    assert.equal(await sheetValue("--wipe"), 0);

    // The Résumé agent rebuilds the page; by the fifth agent it is the new one.
    await goTo(0.5, "agents");
    assert.equal(await state("agent", 3), "done");
    assert.equal(await state("agent", 4), "active");
    assert.equal(await state("art", 3), "on");
    assert.equal(await sheetValue("--wipe"), 1);

    // It lands on the desk. She reaches down for it, pinches it, and brings it up.
    await goTo(0.73, "desk");
    await page.waitForFunction(() =>
      document.querySelector('[data-j="limbs-reader"]')?.hasAttribute("data-on"),
    );
    assert((await turned("arm-hr")) > -25);
    await goTo(0.774, "pickup");
    await settles("arm-hr", "below", -55);
    // On the desk the page is still lying flat.
    assert(
      await stage
        .locator('[data-j="sheet"]')
        .evaluate((node) => /rotateX\((6|7)\d/.test(node.style.transform)),
    );
    await goTo(0.86, "read");
    await settles("arm-hr", "within", 8);
    assert.equal(
      await stage
        .locator('[data-j="thumb-hr"]')
        .evaluate((node) => Number(node.style.opacity)),
      1,
    );
    assert((await sheetValue("--read")) > 1);
    await goTo(0.94, "selected");
    assert.equal(await sheetValue("--stamp"), 1);
    assert.equal(await shown("selected"), "");
    assert(
      await stage
        .locator('[data-ch="selected"]')
        .getByRole("link", { name: "Open Career Studio" })
        .isVisible(),
    );

    // The closing shot pulls back to the whole building.
    await goTo(1, "wide");
    assert.equal(
      await stage.locator('[data-j="ping"]').getAttribute("data-on"),
      "",
    );
    assert.equal(await noOverflow(page), true);

    // Scrolling back retraces the same story.
    await goTo(0, "hold");
    assert.equal(await sheetValue("--stamp"), 0);
    assert.equal(await sheetValue("--wipe"), 0);
    assert.equal(await state("agent", 0), "idle");

    // Keyboard focus on a link in a later chapter brings that chapter on screen.
    await stage
      .locator('[data-ch="selected"]')
      .getByRole("link", { name: "Open Career Studio" })
      .focus();
    await page.waitForFunction(
      () => document.querySelector("#main-content")?.dataset.phase === "selected",
    );

    assert.deepEqual(errors, []);
    await page.close();
    console.log("Homepage (pinned story) passed at", width, "px");
  }
} finally {
  await browser.close();
}
