import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const origin = process.env.TAYO_TEST_URL || "http://localhost:4180";
const browser = await chromium.launch({
  executablePath: process.env.TAYO_CHROMIUM || undefined,
});
try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      reducedMotion: "reduce",
      acceptDownloads: true,
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    assert.equal((await page.goto(origin + "/shield")).status(), 200);
    await page.getByRole("heading", { name: "InterviewShield." }).waitFor();
    await page
      .getByRole("textbox", { name: "Interview role" })
      .fill("Platform engineer");
    await page.getByRole("button", { name: "Rehearse on this device" }).click();
    await page.getByRole("button", { name: "I agree to this session" }).click();
    await page.getByRole("button", { name: "Start interview" }).click();
    await page.getByRole("button", { name: /Which alternative/ }).click();
    await page.getByRole("button", { name: "Close interview" }).click();
    await page.getByRole("heading", { name: "Session report" }).waitFor();
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download record" }).click();
    assert.equal(
      (await download).suggestedFilename(),
      "tayo-interview-record.txt",
    );
    assert(await page.getByText(/Follow-up asked/).isVisible());
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    if (process.env.TAYO_CAPTURE_DIR) {
      await mkdir(process.env.TAYO_CAPTURE_DIR, { recursive: true });
      await page.screenshot({
        path: process.env.TAYO_CAPTURE_DIR + "/shield-" + width + ".png",
      });
    }
    await page.getByRole("button", { name: "Delete session" }).click();
    await page.getByRole("button", { name: "Confirm deletion" }).click();
    await page.getByText("Session deleted.").waitFor();
    assert.deepEqual(errors, []);
    await page.close();
    console.log(
      "Shield consent, interview, export and erasure passed at",
      width,
    );
  }
} finally {
  await browser.close();
}
