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
    const header = page.locator("header").filter({ has: page.getByRole("link", { name: "Tayo home" }) });
    const star = header.getByRole("link", { name: "Star Tayo on GitHub" });
    assert.equal(await star.getAttribute("href"), "https://github.com/Shashwatology/Tayo");
    await header.getByRole("link", { name: "Tayo home" }).focus();
    await page.keyboard.press("Tab");
    assert(await star.evaluate((link) => link === document.activeElement));
    const bounds = await star.boundingBox();
    assert(bounds && bounds.width >= 44 && bounds.height >= 44);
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
      await story.getByRole("heading", { name: "Someone opens it." }).isVisible(),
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
      const controlledId = await menu.getAttribute("aria-controls");
      assert(controlledId);
      assert.equal(await page.evaluate((id) => document.getElementById(id)?.hidden, controlledId), true);
      await menu.click();
      const mobileNav = page.getByRole("navigation", { name: "Mobile navigation" });
      assert(await mobileNav.isVisible());
      const close = page.getByRole("button", { name: "Close navigation" });
      assert.equal(await close.getAttribute("aria-expanded"), "true");
      const menuBounds = await mobileNav.boundingBox();
      assert(menuBounds && menuBounds.x >= 0 && menuBounds.x + menuBounds.width <= width);
      await page.keyboard.press("Escape");
      assert.equal(await menu.getAttribute("aria-expanded"), "false");
      assert(await menu.evaluate((node) => node === document.activeElement));
      assert.equal(await page.evaluate((id) => document.getElementById(id)?.hidden, controlledId), true);
      await menu.click();
      await mobileNav.getByRole("link", { name: "The agents" }).click();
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
    }
    assert.deepEqual(errors, []);
    await page.close();
    console.log("Homepage (reading order) passed at", width, "px");
  }

  // Pinned story: scroll forwards and backwards through every moment.
  // The navbar. The tray of links stands in the middle of the bar wherever it
  // is shown, clear of what is on either side; a bar too narrow for that
  // offers the menu instead.
  for (const width of [1440, 932, 901, 800]) {
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    await page.goto(url, { waitUntil: "networkidle" });
    const tray = page.getByRole("navigation", { name: "Primary navigation" });
    if (width > 900) {
      const at = await tray.evaluate((node) => {
        const box = node.getBoundingClientRect();
        const brand = document
          .querySelector('a[aria-label="Tayo home"]')
          .getBoundingClientRect();
        const next = Array.from(node.nextElementSibling.children)
          .find((child) => getComputedStyle(child).display !== "none")
          .getBoundingClientRect();
        return {
          off: (box.left + box.right) / 2 - document.documentElement.clientWidth / 2,
          before: box.left - brand.right,
          after: next.left - box.right,
        };
      });
      assert(Math.abs(at.off) <= 1, "tray is off centre by " + at.off);
      assert(at.before >= 12 && at.after >= 12, JSON.stringify(at));
    } else {
      assert.equal(await tray.isVisible(), false);
      await page.getByRole("button", { name: "Open navigation" }).click();
      assert(
        await page
          .getByRole("navigation", { name: "Mobile navigation" })
          .getByRole("link", { name: "Sign in" })
          .isVisible(),
      );
    }
    assert.equal(await noOverflow(page), true);
    await page.close();
    console.log("Navbar passed at", width, "px");
  }

  // The middle size is a narrower landscape window, such as a preview pane:
  // there the chart is a list beside the page.
  for (const [width, height] of [
    [1440, 900],
    [932, 730],
    [390, 844],
  ]) {
    const page = await browser.newPage({ viewport: { width, height } });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(url, { waitUntil: "networkidle" });
    const story = page.locator("#main-content");
    const stage = story.locator('[data-j="stage"]');
    await page.waitForFunction(
      () => document.querySelector("#main-content")?.dataset.phase === "desk",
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
    const part = (name) => stage.locator('[data-j="' + name + '"]');
    const state = (name, index) =>
      part(name).nth(index).getAttribute("data-state");
    const sheetValue = (name) =>
      part("sheet").evaluate(
        (node, key) => Number(node.style.getPropertyValue(key)),
        name,
      );
    const shown = (chapter) =>
      stage.locator('[data-ch="' + chapter + '"]').getAttribute("data-on");
    // How far the row of scenes has been moved: right is negative x, up is positive y.
    const rowAt = () =>
      part("row").evaluate((node) => {
        const found = /translate3d\((-?[\d.]+)px,\s*(-?[\d.]+)px/.exec(
          node.style.transform,
        );
        return found ? [Number(found[1]), Number(found[2])] : [0, 0];
      });

    // He is at his desk. Nothing has been printed yet.
    assert.equal(await shown("hero"), "");
    if (width > height) {
      // Beside him, the opening paragraph has nothing behind it but the wall:
      // every line stops short of his back, and the last one ends above the
      // top of his chair. Both are read off the 2752-wide picture.
      const clear = await stage.locator('[data-ch="hero"]').evaluate((hero) => {
        const shot = document
          .querySelector('#main-content [data-j="shot-desk"]')
          .getBoundingClientRect();
        const back = shot.left + (shot.width * 1150) / 2752;
        const chair = shot.top + (shot.width * 805) / 2752;
        const lede = Array.from(hero.querySelectorAll("p")).find((node) =>
          node.textContent.startsWith("You did the work."),
        );
        const range = document.createRange();
        range.selectNodeContents(lede);
        const lines = Array.from(range.getClientRects());
        return {
          lines: lines.length,
          aside: Math.min(...lines.map((line) => back - line.right)),
          above: chair - Math.max(...lines.map((line) => line.bottom)),
          card: getComputedStyle(hero).backgroundColor,
        };
      });
      assert(clear.lines >= 2);
      assert(clear.aside >= 12, "paragraph runs under him: " + clear.aside);
      assert(clear.above >= 0, "paragraph reaches his chair: " + clear.above);
      assert.equal(clear.card, "rgba(0, 0, 0, 0)");
    }
    // Each of the two people has clips laid over their picture. A clip is only
    // fetched once the story is near it, so the last ones have not been asked for.
    for (const who of ["him", "her"]) {
      const clips = stage.locator(
        '[data-j="actor"][data-who="' + who + '"] video',
      );
      assert((await clips.count()) >= 1);
      assert.equal(await clips.last().getAttribute("preload"), "none");
    }
    assert.equal(
      await part("sheet").evaluate((node) => node.style.visibility),
      "hidden",
    );
    assert.equal(await sheetValue("--wipe"), 0);
    assert.equal(await sheetValue("--stamp"), 0);

    // The page comes out of the printer, with the printer drawn over it.
    await goTo(0.045, "print");
    assert.equal(
      await part("sheet").evaluate((node) => node.style.visibility),
      "visible",
    );
    assert.equal(
      await part("printer").evaluate((node) => node.style.opacity),
      "1",
    );

    // He folds it in three: a hinge of the sheet is well on its way round.
    await goTo(0.13, "fold");
    assert(
      await part("strip").evaluateAll((nodes) =>
        nodes.some((node) => {
          const found = /rotateX\(([\d.]+)deg\)/.exec(node.style.transform);
          return found && Number(found[1]) > 90;
        }),
      ),
    );

    // It goes into the envelope, which is sealed and addressed.
    await goTo(0.207, "seal");
    assert(
      Number(await part("env-front").evaluate((node) => node.style.opacity)) >
        0.95,
    );
    // The scroll settles within a hair of the mark, so the seal is all but set.
    assert(
      Number(
        await part("env-front").evaluate((node) =>
          node.style.getPropertyValue("--seal"),
        ),
      ) > 0.95,
    );

    // In the Tayo system the five agents light in order and leave their work beside the page.
    await goTo(0.45, "agents");
    assert.equal(await shown("agents"), "");
    assert.equal(await state("agent", 0), "done");
    assert.equal(await state("agent", 1), "active");
    assert.equal(await state("agent", 4), "idle");
    assert.equal(await state("art", 0), "on");
    assert.equal(await state("art", 3), "idle");
    assert.equal(await sheetValue("--wipe"), 0);
    // The story has moved one scene to the right.
    const atTayo = await rowAt();
    assert(atTayo[0] < -width * 0.9);
    assert.equal(atTayo[1], 0);
    // In the sorting room the desk of the agent at work is the one that is lit.
    const desk = (id) =>
      stage
        .locator('[data-j="station"][data-station="' + id + '"]')
        .getAttribute("data-state");
    assert.equal(await desk("research"), "done");
    assert.equal(await desk("resume"), "active");
    assert.equal(await desk("prep"), "idle");
    // The page is parked in its place beside the chart.
    const parked = () =>
      page.evaluate(() => {
        const box = (name) =>
          document
            .querySelector('#main-content [data-j="' + name + '"]')
            .getBoundingClientRect();
        const sheet = box("sheet");
        const slot = box("slot");
        return (
          sheet.width > 100 &&
          Math.abs(sheet.left - slot.left) < 2 &&
          Math.abs(sheet.top - slot.top) < 2 &&
          Math.abs(sheet.width - slot.width) < 2
        );
      });
    assert.equal(await parked(), true);
    if (width > height && width < 1040) {
      // A list: each row says what its agent does, and after its turn, what
      // it has to show for it.
      const rowLine = (index, text) =>
        part("agent")
          .nth(index)
          .getByText(text)
          .evaluate((node) => ({
            high: node.getBoundingClientRect().height,
            seen: getComputedStyle(node).opacity,
          }));
      await page.waitForFunction(() => {
        const rows = document.querySelectorAll('#main-content [data-j="agent"]');
        const did = rows[0]?.querySelector('span[aria-hidden="true"] b');
        return did && getComputedStyle(did.parentElement).opacity === "1";
      });
      const working = await rowLine(1, "Rebuilds the page around work you can show.");
      assert(working.high > 8);
      assert.equal(working.seen, "1");
      const waiting = await rowLine(4, "Turns the role into questions to practise.");
      assert(waiting.high > 8);
      // The first agent is done: its row now shows what it found instead.
      assert.equal(
        await part("agent")
          .nth(0)
          .getByText("Sample role", { exact: true })
          .evaluate((label) => getComputedStyle(label.parentElement).opacity),
        "1",
      );
      assert.equal(
        (await rowLine(0, "Finds open roles that match your skills.")).seen,
        "0",
      );
    }
    if (width >= 1040) {
      // Pointing at a card lights its desk; pressing it plays that agent's turn.
      const card = part("agent").nth(3);
      await card.hover();
      assert.equal(await story.getAttribute("data-peek"), "scheduler");
      await card
        .getByRole("button", { name: "Show the Scheduler agent at work" })
        .click();
      await page.waitForFunction(
        () =>
          document
            .querySelectorAll('#main-content [data-j="agent"]')[3]
            ?.getAttribute("data-state") === "active",
      );
      await page.mouse.move(2, 2);
      assert.equal(await story.getAttribute("data-peek"), null);
    }

    // The second agent rebuilds the page; by the fifth agent it is the new one.
    await goTo(0.6, "agents");
    assert.equal(await state("agent", 3), "done");
    assert.equal(await state("agent", 4), "active");
    assert.equal(await state("art", 3), "on");
    assert.equal(await sheetValue("--wipe"), 1);

    // If the chart is put in afresh (as when it mounts again), the story
    // takes hold of the new one: its cards are lit and the page stays put.
    await page.evaluate(() => {
      const flow = document.querySelector('#main-content [data-j="flow"]');
      const copy = flow.cloneNode(true);
      for (const node of copy.querySelectorAll('[data-j="agent"]'))
        node.setAttribute("data-state", "done");
      copy.setAttribute("data-copy", "");
      window.tayoFlow = flow;
      flow.replaceWith(copy);
    });
    await page.waitForFunction(
      () =>
        document
          .querySelectorAll('#main-content [data-copy] [data-j="agent"]')[4]
          ?.getAttribute("data-state") === "active",
    );
    assert.equal(await parked(), true);
    await page.evaluate(() => {
      document.querySelector("#main-content [data-copy]").replaceWith(window.tayoFlow);
      delete window.tayoFlow;
    });
    await page.waitForFunction(
      () =>
        !document.querySelector("#main-content [data-copy]") &&
        document
          .querySelector('#main-content [data-j="flow"]')
          ?.style.getPropertyValue("--step") !== "",
    );
    assert.equal(await state("agent", 4), "active");
    assert.equal(await parked(), true);

    // It reaches her office, which is up and to the right: it never goes down.
    await goTo(0.86, "read");
    const atOffice = await rowAt();
    assert(atOffice[0] < atTayo[0] - width * 0.9);
    assert(atOffice[1] > 10);
    assert.equal(await part("screen").getAttribute("data-on"), "");
    assert((await sheetValue("--read")) > 1);
    // The page sits on her screen, once the screen has finished opening.
    await page.waitForFunction(() => {
      const box = (name) =>
        document
          .querySelector('#main-content [data-j="' + name + '"]')
          .getBoundingClientRect();
      const sheet = box("sheet");
      const screen = box("screen");
      return (
        sheet.left >= screen.left - 2 &&
        sheet.right <= screen.right + 2 &&
        sheet.top >= screen.top - 2
      );
    });

    // She presses Select.
    await goTo(0.94, "selected");
    assert.equal(await sheetValue("--stamp"), 1);
    assert.equal(await part("screen").getAttribute("data-chosen"), "");
    assert.equal(await shown("selected"), "");
    assert(
      await stage
        .locator('[data-ch="selected"]')
        .getByRole("link", { name: "Open Career Studio" })
        .isVisible(),
    );

    // The closing view, and the news reaching him.
    await goTo(1, "wide");
    assert.equal(await part("ping").getAttribute("data-on"), "");
    assert.equal(await noOverflow(page), true);
    if (width >= 1040) {
      // The way the page went is drawn to its end: desk, sorting room, her office.
      assert.equal(
        Number(
          await part("route-mask").evaluate(
            (node) => node.style.strokeDashoffset,
          ),
        ),
        0,
      );
      assert(
        (await part("route-line").first().evaluate((node) =>
          node.getTotalLength(),
        )) > width * 1.5,
      );
    }

    // An embedded preview can report itself hidden while it is being looked
    // at. The story must still arrive where the scroll is, not stop part-way.
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", {
        configurable: true,
        get: () => true,
      });
    });
    await goTo(0.5, "agents");
    assert.equal(await shown("agents"), "");
    await page.evaluate(() => {
      delete document.hidden;
    });

    // Scrolling back retraces the same story.
    await goTo(0, "desk");
    assert.equal(await sheetValue("--stamp"), 0);
    assert.equal(await sheetValue("--wipe"), 0);
    assert.equal(await state("agent", 0), "idle");
    assert.deepEqual(await rowAt(), [0, 0]);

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
