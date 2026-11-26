"use client";
import { useEffect, useRef, useState } from "react";
import { Download, Film } from "lucide-react";
import {
  renderBriefing,
  videoFormat,
  type BriefingSlide,
} from "@/lib/studio/briefing-video";
export function BriefingVideo({
  role,
  company,
  round,
  questions,
}: {
  role: string;
  company: string;
  round: string;
  questions: readonly string[];
}) {
  const [slide, setSlide] = useState(0);
  const [result, setResult] = useState<{
    url: string;
    extension: string;
  } | null>(null);
  const [error, setError] = useState("");
  const controller = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      controller.current?.abort();
    },
    [],
  );
  useEffect(
    () => () => {
      if (result) URL.revokeObjectURL(result.url);
    },
    [result],
  );
  const slides: BriefingSlide[] = [
    { label: round, text: role },
    ...questions.map((q, i) => ({
      label: "Practice question " + (i + 1),
      text: q,
    })),
  ];
  async function generate() {
    if (controller.current) return;
    const task = new AbortController();
    controller.current = task;
    setError("");
    setSlide(1);
    setResult(null);
    try {
      const blob = await renderBriefing(company, slides, task.signal, setSlide);
      if (!task.signal.aborted)
        setResult({
          url: URL.createObjectURL(blob),
          extension: blob.type.includes("mp4") ? "mp4" : "webm",
        });
    } catch (e) {
      if (!task.signal.aborted)
        setError(
          e instanceof Error ? e.message : "Video export is unavailable.",
        );
    } finally {
      if (!task.signal.aborted) setSlide(0);
      controller.current = null;
    }
  }
  const supported = !!videoFormat();
  return (
    <section className="stu-panel">
      <div className="stu-panel-title">
        <h2>Video briefing</h2>
        <Film size={20} />
      </div>
      <p>
        {supported
          ? "Create a silent study video with the selected role, employer and round-specific practice questions. Keep this tab open during export."
          : "This browser cannot export a video. The downloadable interview guide above contains the same questions."}
      </p>
      {supported && (
        <div className="stu-actions">
          {!result && (
            <button
              className="stu-outline"
              onClick={() => void generate()}
              disabled={slide > 0}
            >
              <Film size={15} /> Generate briefing video
            </button>
          )}
          {slide > 0 && (
            <button
              className="stu-text"
              onClick={() => {
                controller.current?.abort();
                setSlide(0);
              }}
            >
              Cancel export
            </button>
          )}
          {result && (
            <a
              className="stu-btn"
              href={result.url}
              download={"Tayo-interview-briefing." + result.extension}
            >
              <Download size={15} /> Download briefing video
            </a>
          )}
        </div>
      )}
      {result && (
        <video
          style={{ width: "100%", borderRadius: "8px", marginTop: "12px" }}
          controls
          preload="metadata"
          aria-label={"Silent interview briefing for " + role}
          src={result.url}
        />
      )}
      {(slide > 0 || error) && (
        <small role="status">
          {error ||
            "Rendering slide " +
              slide +
              " of " +
              slides.length +
              " on this device…"}
        </small>
      )}
    </section>
  );
}
