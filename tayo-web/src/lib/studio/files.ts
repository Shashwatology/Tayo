export async function readResume(file: File): Promise<string> {
  if (file.size > 5 * 1024 * 1024) throw new Error("Choose a file under 5 MB.");
  let source = "";
  if (/\.pdf$/i.test(file.name)) {
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/build/pdf.worker.min.mjs",
      import.meta.url,
    ).toString();
    const task = pdfjs.getDocument({
      data: new Uint8Array(await file.arrayBuffer()),
      useSystemFonts: true,
    });
    try {
      const document = await task.promise;
      if (document.numPages > 30)
        throw new Error("Choose a résumé of 30 pages or fewer.");
      const pages: string[] = [];
      for (let n = 1; n <= document.numPages; n++) {
        const page = await document.getPage(n);
        const text = await page.getTextContent();
        pages.push(
          text.items
            .flatMap((i) =>
              "str" in i ? [i.str + (i.hasEOL ? "\n" : " ")] : [],
            )
            .join(""),
        );
      }
      source = pages.join("\n");
    } finally {
      await task.destroy();
    }
  } else if (/\.(txt|md)$/i.test(file.name)) source = await file.text();
  else throw new Error("Choose a PDF, TXT or Markdown file.");
  if (!source.trim())
    throw new Error(
      "This file has no readable text. Paste your résumé or upload a text-based PDF.",
    );
  if (source.length > 60000)
    throw new Error("Keep the résumé under 60,000 characters.");
  return source.trim();
}
export function download(
  name: string,
  text: string,
  mime = "text/plain;charset=utf-8",
) {
  const link = document.createElement("a");
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
export function printGuide(text: string) {
  const win = window.open("", "_blank");
  if (!win) throw new Error("Allow a print window or use Download guide.");
  win.opener = null;
  win.document.title = "Tayo interview guide";
  const paper = win.document.createElement("main");
  paper.style.cssText =
    "max-width:720px;margin:40px auto;font:15px/1.6 Arial,sans-serif;white-space:pre-wrap;overflow-wrap:anywhere;color:#202522";
  paper.textContent = text;
  win.document.body.append(paper);
  win.focus();
  win.print();
}
