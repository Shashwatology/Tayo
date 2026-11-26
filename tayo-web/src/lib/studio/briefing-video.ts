export type BriefingSlide = { label: string; text: string };
export function videoFormat() {
  if (
    typeof window === "undefined" ||
    typeof HTMLCanvasElement.prototype.captureStream !== "function" ||
    typeof window.MediaRecorder?.isTypeSupported !== "function"
  )
    return "";
  return (
    ["video/webm;codecs=vp8", "video/webm", "video/mp4"].find((type) =>
      MediaRecorder.isTypeSupported(type),
    ) ?? ""
  );
}
function lines(ctx: CanvasRenderingContext2D, text: string, width: number) {
  const rows: string[] = [];
  let line = "";
  for (const word of text.trim().split(/\s+/)) {
    const joined = line ? line + " " + word : word;
    if (line && ctx.measureText(joined).width > width) {
      rows.push(line);
      line = word;
    } else line = joined;
  }
  if (line) rows.push(line);
  return rows;
}
function paint(
  ctx: CanvasRenderingContext2D,
  company: string,
  slides: BriefingSlide[],
  index: number,
  progress: number,
) {
  const slide = slides[index];
  ctx.fillStyle = "#f7f5ef";
  ctx.fillRect(0, 0, 960, 540);
  ctx.fillStyle = "#1b211f";
  ctx.font = "bold 42px Georgia, serif";
  ctx.fillText("Tayo.", 48, 69);
  ctx.font = "19px Arial, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(company.slice(0, 80), 912, 65, 640);
  ctx.textAlign = "left";
  ctx.fillStyle = "#cdcec4";
  ctx.fillRect(48, 96, 864, 2);
  ctx.fillStyle = "#aa371d";
  ctx.font = "bold 18px Arial, sans-serif";
  ctx.fillText(slide.label.toUpperCase(), 50, 151);
  ctx.fillStyle = "#1b211f";
  let size = 49;
  ctx.font = size + "px Georgia, serif";
  let rows = lines(ctx, slide.text, 850);
  while (rows.length * size * 1.25 > 255 && size > 26) {
    size -= 2;
    ctx.font = size + "px Georgia, serif";
    rows = lines(ctx, slide.text, 850);
  }
  const visible = rows.slice(0, 7);
  visible.forEach((row, i) =>
    ctx.fillText(
      row + (i === 6 && rows.length > 7 ? "…" : ""),
      48,
      220 + i * size * 1.25,
      852,
    ),
  );
  ctx.fillStyle = "#586059";
  ctx.font = "16px Arial, sans-serif";
  ctx.fillText("Interview preparation", 48, 483);
  ctx.textAlign = "right";
  ctx.fillText(index + 1 + " / " + slides.length, 912, 483);
  ctx.textAlign = "left";
  ctx.fillStyle = "#d5d7cc";
  ctx.fillRect(48, 501, 864, 4);
  ctx.fillStyle = "#aa371d";
  ctx.fillRect(48, 501, 864 * progress, 4);
}
export async function renderBriefing(
  company: string,
  slides: BriefingSlide[],
  signal: AbortSignal,
  onSlide: (n: number) => void,
): Promise<Blob> {
  const mime = videoFormat();
  if (!mime || !slides.length)
    throw new Error(
      "Video export is unavailable. Download the text guide instead.",
    );
  signal.throwIfAborted();
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 540;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("Your browser could not prepare the video canvas.");
  const stream = canvas.captureStream(8);
  let timer: ReturnType<typeof setInterval> | undefined;
  try {
    const recorder = new MediaRecorder(stream, {
      mimeType: mime,
      videoBitsPerSecond: 650000,
    });
    const chunks: BlobPart[] = [];
    const lengths = slides.map((slide) =>
      Math.min(
        8500,
        Math.max(4200, slide.text.trim().split(/\s+/).length * 370),
      ),
    );
    const duration = lengths.reduce((sum, n) => sum + n, 0);
    return await new Promise<Blob>((resolve, reject) => {
      const stop = () => {
        if (recorder.state !== "inactive") recorder.stop();
      };
      const abort = () => {
        stop();
        reject(new DOMException("Cancelled", "AbortError"));
      };
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      recorder.onerror = () => {
        signal.removeEventListener("abort", abort);
        stop();
        reject(
          new Error("Video export failed. Download the text guide instead."),
        );
      };
      recorder.onstop = () => {
        signal.removeEventListener("abort", abort);
        if (signal.aborted) return;
        const blob = new Blob(chunks, { type: recorder.mimeType });
        if (blob.size) resolve(blob);
        else
          reject(
            new Error(
              "The browser returned an empty video. Download the text guide instead.",
            ),
          );
      };
      recorder.start(1000);
      signal.addEventListener("abort", abort, { once: true });
      const start = performance.now();
      let index = 0;
      let boundary = lengths[0];
      paint(ctx, company, slides, 0, 0);
      onSlide(1);
      timer = setInterval(() => {
        const elapsed = performance.now() - start;
        if (elapsed >= duration) {
          stop();
          return;
        }
        while (elapsed >= boundary && index + 1 < slides.length) {
          index++;
          boundary += lengths[index];
          onSlide(index + 1);
        }
        paint(ctx, company, slides, index, elapsed / duration);
      }, 125);
    });
  } finally {
    clearInterval(timer);
    stream.getTracks().forEach((t) => t.stop());
  }
}
