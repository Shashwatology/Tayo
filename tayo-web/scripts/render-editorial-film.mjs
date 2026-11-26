/** Render the silent editorial film from the running homepage. Requires Playwright, Chromium and FFmpeg. */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.TAYO_PLAYWRIGHT_PATH || "playwright");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const output = path.join(root, "public", "editorial");
const url = process.argv[2] || "http://localhost:3000";
const width = 1280,
  height = 720,
  fps = 24,
  seconds = 4;
const scenes = [
  {
    tab: "",
    title: "Your next move.",
    text: "A career workspace from résumé to interview.",
    label: "Inside Tayo",
  },
  {
    tab: "Career map",
    title: "Start with evidence.",
    text: "Turn your projects into a map of strengths and learning goals.",
    label: "Career map",
  },
  {
    tab: "Application",
    title: "Shape the application.",
    text: "Compare role requirements with the experience you can demonstrate.",
    label: "Application",
  },
  {
    tab: "Interview",
    title: "Prepare for the room.",
    text: "Carry technical exercises and project stories into your interview guide.",
    label: "Interview prep",
  },
];
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.TAYO_CHROMIUM || undefined,
  headless: true,
});
let encoder;
try {
  const web = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
    deviceScaleFactor: 2,
    reducedMotion: "reduce",
  });
  await web.goto(url, { waitUntil: "networkidle" });
  await web.evaluate(() => document.fonts.ready);
  const images = [];
  const data = async (file, mime) =>
    "data:" + mime + ";base64," + (await readFile(file)).toString("base64");
  const font = await data(
    path.join(output, "instrument-serif.woff2"),
    "font/woff2",
  );
  const mark = await data(
    path.join(root, "public", "brand", "tayo-mark.svg"),
    "image/svg+xml",
  );
  for (const scene of scenes) {
    if (!scene.tab) {
      images.push(
        await data(path.join(output, "paper-steps.webp"), "image/webp"),
      );
      continue;
    }
    await web.getByRole("tab", { name: scene.tab, exact: true }).click();
    const card = await web
      .getByRole("article", { name: /^Example / })
      .screenshot({ animations: "disabled" });
    images.push("data:image/png;base64," + card.toString("base64"));
  }
  const stage = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: 1,
  });
  const frames = seconds * fps;
  encoder = spawn(
    "ffmpeg",
    [
      "-hide_banner",
      "-loglevel",
      "error",
      "-y",
      "-f",
      "image2pipe",
      "-framerate",
      String(fps),
      "-vcodec",
      "mjpeg",
      "-i",
      "pipe:0",
      "-an",
      "-c:v",
      "libx264",
      "-preset",
      "fast",
      "-crf",
      "20",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      path.join(output, "inside-tayo.mp4"),
    ],
    { stdio: ["pipe", "ignore", "inherit"] },
  );
  const finish = once(encoder, "close");
  for (const [index, scene] of scenes.entries()) {
    console.log("Rendering", scene.label);
    const page = `<!doctype html><meta charset=utf-8><style>
      @font-face{font-family:Editorial;src:url(${font})}*{box-sizing:border-box}html,body{margin:0;height:100%;overflow:hidden;background:#f8f7f2;color:#1b201e}body{font-family:Arial,sans-serif;padding:38px 49px}.bar{display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #9ba093;padding-bottom:17px}.brand{display:flex;align-items:center;gap:4px;font-size:34px;font-weight:bold;letter-spacing:-2px}.brand img{width:39px}.label,small{font-family:Consolas,monospace;font-size:13px;letter-spacing:2px;text-transform:uppercase}main{height:548px;display:grid;grid-template-columns:46% 54%;align-items:center}h1{font-family:Editorial,Georgia,serif;font-size:109px;font-weight:400;line-height:.91;letter-spacing:-4px;max-width:475px;margin:18px 0 25px}p{max-width:378px;font-size:22px;line-height:1.4;margin:0;color:#4e5750}.art{display:grid;place-items:center;height:423px;background:#e5e9df;overflow:hidden;border-radius:3px}.art img{width:86%;box-shadow:0 13px 28px #13200b1c}.art.photo img{width:100%;height:100%;object-fit:cover;box-shadow:none}footer{border-top:1px solid #a0a69b;padding-top:15px;display:flex;align-items:center;justify-content:space-between}footer b{color:#b63b1b}.rule{width:65%;height:2px;background:#c6cbbf}.progress{height:100%;background:#b63b1b;transform-origin:left center}</style>
      <div class="bar"><span class="brand"><img src="${mark}" alt="">Tayo</span><span class="label">Career studio</span></div><main><section><small>${scene.label}</small><h1>${scene.title}</h1><p>${scene.text}</p></section><div class="art ${scene.tab ? "" : "photo"}"><img src="${images[index]}" alt=""></div></main><footer><small>Product film</small><div class="rule"><div class="progress"></div></div><small><b>0${index + 1}</b> / 04</small></footer>`;
    await stage.setContent(page, { waitUntil: "load", timeout: 12000 });
    await stage.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map((image) => image.decode()));
    });
    for (let frame = 0; frame < frames; frame++) {
      const t = frame / (frames - 1);
      await stage.evaluate(
        ({ t, index }) => {
          const art = document.querySelector(".art img");
          const copy = document.querySelector("section");
          art.style.transform = "scale(" + (1 + t * 0.035) + ")";
          copy.style.transform =
            "translateY(" + 10 * (1 - Math.min(1, t * 5)) ** 2 + "px)";
          document.querySelector(".progress").style.transform =
            "scaleX(" + (index + t) / 4 + ")";
        },
        { t, index },
      );
      const jpeg = await stage.screenshot({ type: "jpeg", quality: 86 });
      if (!encoder.stdin.write(jpeg)) await once(encoder.stdin, "drain");
      if (index === 0 && frame === 12)
        await writeFile(path.join(output, "film-poster.jpg"), jpeg);
    }
  }
  encoder.stdin.end();
  const [status] = await finish;
  if (status !== 0) throw new Error("FFmpeg exited with status " + status);
} finally {
  if (encoder && encoder.exitCode === null) encoder.kill();
  await browser.close();
}
