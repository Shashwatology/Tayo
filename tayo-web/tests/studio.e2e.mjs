import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fillContactFields } from "../../extension/fill.js";

const base =
  process.env.TAYO_TEST_URL ||
  process.env.STUDIO_TEST_URL ||
  "http://localhost:3211";
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.TAYO_CHROMIUM || undefined,
  channel: process.env.STUDIO_BROWSER_CHANNEL || undefined,
});
try {
  const context = await browser.newContext({
    viewport: { width: 1320, height: 900 },
    colorScheme: "light",
  });
  const page = await context.newPage();
  const extension = await context.request.get(
    base + "/assisted-apply/tayo-assisted-apply.zip",
  );
  assert.equal(extension.status(), 200);
  assert.match(extension.headers()["content-type"], /application\/zip/);
  assert.equal((await extension.body()).subarray(0, 2).toString(), "PK");
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const resume =
    "Built a React and TypeScript service for curriculum teams. Used SQL to reconcile payroll reports.";
  const sheet = await context.newPage();
  await sheet.setContent(
    "<main><h1>Test Candidate</h1><p>" + resume + "</p></main>",
  );
  const buffer = await sheet.pdf();
  await sheet.close();
  // These journeys run where sign-in is not configured: the studio has to stay open and say so.
  await page.goto(base + "/login");
  await page.getByRole("link", { name: "Continue on this device" }).click();
  await page.waitForURL("**/studio");
  await page.goto(base + "/studio");
  await page
    .getByText(/Sign-in is (not|only partly) set up on this deployment/)
    .waitFor();
  await page.getByLabel("Your name").fill("Test Candidate");
  await page.getByLabel("Target role").fill("Software Engineer");
  await page.getByLabel("Choose a résumé file").setInputFiles({
    name: "candidate.pdf",
    mimeType: "application/pdf",
    buffer,
  });
  await page.waitForFunction(
    () => document.querySelector("textarea")?.value.includes("TypeScript"),
    undefined,
    { timeout: 20000 },
  );
  await page.getByRole("button", { name: "Build career map" }).click();
  await page.getByText("Paths in your résumé").waitFor();
  await page.getByRole("button", { name: "Job discovery" }).click();
  await page
    .getByLabel("Role title", { exact: true })
    .last()
    .fill("Software Engineer");
  await page.getByLabel("Company", { exact: true }).fill("Example Co");
  await page.getByText("Posting details & application channel").click();
  await page
    .getByLabel("Application channel", { exact: true })
    .selectOption("Naukri");
  await page.getByLabel("Posting location").fill("Bengaluru");
  await page.getByLabel("Maximum annual CTC").fill("26");
  await page.getByLabel("Maximum accepted notice").fill("45");
  await page
    .getByLabel("Job description")
    .fill("Develop React, TypeScript and Python services.");
  await page.getByRole("button", { name: "Save to tracker" }).click();
  await page.getByLabel("Application stage").selectOption("Interview");
  await page
    .getByRole("textbox", { name: "CV version", exact: true })
    .fill("Engineering v1");
  await page.getByLabel("Group outcomes by").selectOption("channel");
  await page.getByText("1 callback / 1 submitted · 100%").waitFor();
  await page.getByText("Filter by CTC, notice period or location").click();
  await page.getByLabel("Minimum CTC").fill("27");
  await page.getByText("No roles match these filters.").waitFor();
  await page.getByLabel("Minimum CTC").fill("25");
  await page.getByLabel("My notice period").fill("30");
  await page.getByLabel("Location contains").fill("Bengaluru");
  await page.getByLabel("Follow-up date").fill("2026-12-01");
  const file = async (name) => {
    const awaited = page.waitForEvent("download");
    await page.getByRole("button", { name }).click();
    return readFile(await (await awaited).path(), "utf8");
  };
  assert.match(await file("Export reminder"), /DTSTART;VALUE=DATE:20261201/);
  assert.match(await file("Download ATS text résumé"), /TypeScript/);
  // Claude is optional and needs the sign-in this deployment lacks: its actions are off, say why, and the standard drafts stay.
  const claudeOff = async (name) => {
    const button = page.getByRole("button", { name });
    assert.ok(await button.isDisabled(), name);
    assert.match(
      await button.evaluate(
        (node) =>
          document.getElementById(node.getAttribute("aria-describedby"))
            ?.textContent ?? "",
      ),
      /^Claude needs sign-in, which is (not|only partly) set up on this deployment\.$/,
      name,
    );
  };
  await claudeOff("Write with Claude");
  assert.match(
    await page.getByLabel("Edit draft").inputValue(),
    /applying for the Software Engineer position at Example Co/,
  );
  for (const route of ["draft", "tailor", "prep"]) {
    const reply = await context.request.post(
      base + "/api/studio/ai/" + route,
      { data: {} },
    );
    assert.ok([401, 501].includes(reply.status()), route + " " + reply.status());
    assert.equal(typeof (await reply.json()).error, "string");
  }
  await page.getByRole("button", { name: "Prepare for interview" }).click();
  await claudeOff("Write guide with Claude");
  const guide = await file("Download guide");
  assert.match(guide, /Example Co/);
  assert.match(guide, /DSA/);
  assert.match(guide, /Python/);
  const popup = context.waitForEvent("page");
  await page.getByRole("button", { name: "Print / save PDF" }).click();
  const printable = await popup;
  assert.match(await printable.locator("main").innerText(), /Example Co/);
  // The original tab is already in the browser's native print flow.
  const printCopy = await context.newPage();
  await printCopy.setContent(await printable.content());
  assert.equal((await printCopy.pdf()).subarray(0, 4).toString(), "%PDF");
  await printCopy.close();
  await printable.close();
  await page.getByRole("button", { name: "Generate briefing video" }).click();
  const videoLink = page.getByRole("link", { name: "Download briefing video" });
  await videoLink.waitFor({ timeout: 65000 });
  const videoFile = page.waitForEvent("download");
  await videoLink.click();
  const recording = await videoFile;
  const bytes = await readFile(await recording.path());
  assert.ok(bytes.length > 2000);
  assert.ok(
    bytes.subarray(0, 4).toString("hex") === "1a45dfa3" ||
      bytes.subarray(4, 8).toString() === "ftyp",
  );
  if (process.env.TAYO_BRIEFING_SAMPLE)
    await recording.saveAs(process.env.TAYO_BRIEFING_SAMPLE);
  await page.waitForFunction(() => {
    const v = document.querySelector("video");
    return v?.videoWidth === 960 && v.videoHeight === 540;
  });
  await page
    .getByLabel("Rehearse your answer")
    .fill("I chose a hash map to detect duplicate identifiers.");
  await page.getByRole("button", { name: "Review answer" }).click();
  await page.getByText("Self-review").waitFor();
  await page
    .getByRole("button", { name: "Account & data", exact: true })
    .click();
  await page.getByLabel("Remember this workspace").check();
  await page.reload();
  await page.getByRole("button", { name: "Application tracker" }).click();
  assert.equal(
    await page.getByLabel("Application stage").inputValue(),
    "Interview",
  );
  await page.getByRole("button", { name: "Agent desk" }).click();
  await page.getByRole("button", { name: "Résumé Design" }).click();
  await claudeOff("Tailor with Claude");
  await page.getByRole("button", { name: "Outreach", exact: true }).click();
  await claudeOff("Write referral with Claude");
  await page.getByRole("button", { name: "Offer comparison" }).click();
  await page.getByLabel("Annual fixed pay").first().fill("1000000");
  await page.getByLabel("Annual fixed pay").last().fill("1100000");
  await page.getByText(/leads by/).waitFor();
  await page.getByText("Estimate notice-period buyout").click();
  await page.getByLabel("Unserved notice days").fill("10");
  await page.getByLabel("Agreed daily rate").fill("1850");
  await page.getByText("₹18,500.00", { exact: true }).waitFor();
  await page.getByText("Prepare a resignation draft").click();
  await page.getByRole("textbox",{name:"Current employer",exact:true}).fill("Example Team");
  await page.getByLabel("Manager or addressee").fill("Mira");
  await page.getByLabel("Proposed last working day").fill("2027-02-10");
  assert.match(await file("Download resignation draft"), /Dear Mira/);
  await page.getByText("Background verification & portfolio checklist").click();
  await page.getByLabel("Check portfolio links").check();
  assert.match(await file("Download checklist"), /\[x\] Check portfolio links/);
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(
    await page.evaluate(() => document.body.scrollWidth <= window.innerWidth),
  );
  await page.getByRole("button", { name: "Career map", exact: true }).click();
  await page.getByRole("heading", { name: "Career map" }).waitFor();
  assert.ok(
    await page.evaluate(() => document.body.scrollWidth <= window.innerWidth),
  );
  await page
    .getByRole("button", { name: "Account & data", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Clear local workspace", exact: true })
    .click();
  await page.getByRole("button", { name: "Confirm clear workspace" }).click();
  await page.reload();
  assert.equal(await page.getByLabel("Source text").inputValue(), "");
  const fixture = await context.newPage();
  await fixture.setContent(
    '<form><label>First name<input id="first_name"></label><input data-automation-id="legalName-lastName"><label>Email<input type="email" value="existing@example.org"></label><label>Reference email<input type="email" autocomplete="email"></label><input aria-label="Phone" type="tel"><input name="email" hidden><label>University<input id="name"></label><fieldset><legend>Emergency contact</legend><label>Email<input type="email"></label></fieldset><button>Submit</button></form>',
  );
  const changes = await fixture.evaluate(fillContactFields, {
    firstName: "Sample",
    lastName: "Family",
    email: "sample@example.org",
    phone: "1234",
  });
  assert.equal(changes, 3);
  assert.deepEqual(
    await fixture
      .locator("input")
      .evaluateAll((nodes) => nodes.map((n) => n.value)),
    ["Sample", "Family", "existing@example.org", "", "1234", "", "", ""],
  );
  assert.deepEqual(errors, []);
  const fallback=await browser.newPage();
  await fallback.addInitScript(()=>Object.defineProperty(window,"MediaRecorder",{value:undefined}));
  await fallback.goto(base+"/studio");
  await fallback.getByRole("button",{name:"Interview prep",exact:true}).click();
  await fallback.getByText(/This browser cannot export a video/).waitFor();
  assert.ok(await fallback.getByRole("button",{name:"Download guide",exact:true}).isEnabled());
  await fallback.close();
  console.log(
    "Studio checks passed for the open studio without sign-in configuration, PDF import, tracking, document and video exports, video fallback, exit preparation, persistence, mobile layout, assisted autofill and Claude actions that stay off and say why without sign-in.",
  );
} finally {
  await browser.close();
}
