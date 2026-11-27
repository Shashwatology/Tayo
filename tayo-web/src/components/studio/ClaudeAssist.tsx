"use client";
import { useEffect, useId, useRef, useState } from "react";
import { Sparkles, Square } from "lucide-react";
import { firebaseReady, useTayoAccount } from "@/lib/account/client";
import { ClaudeError } from "@/lib/ai/browser";

export function useClaude(fallback: string) {
  const { user, loading } = useTayoAccount();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  async function run<T>(task: (signal: AbortSignal) => Promise<T>) {
    if (request.current) return undefined;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setNote("");
    try {
      return await task(controller.signal);
    } catch (error) {
      if (!controller.signal.aborted)
        setNote(
          (error instanceof ClaudeError
            ? error.message
            : "Claude could not finish this.") +
            " " +
            fallback,
        );
      return undefined;
    } finally {
      request.current = null;
      setBusy(false);
    }
  }
  return {
    busy,
    note,
    setNote,
    run,
    stop: () => request.current?.abort(),
    blocked: !firebaseReady
      ? "Claude needs sign-in, which is not set up on this site yet."
      : loading
        ? "Checking your account…"
        : user
          ? ""
          : "Sign in from Account & data to write with Claude.",
  };
}

export function ClaudeAction({
  claude,
  label,
  sends,
  unavailable,
  onStart,
}: {
  claude: ReturnType<typeof useClaude>;
  label: string;
  sends: string;
  unavailable?: string;
  onStart: () => void;
}) {
  const reason = claude.blocked || unavailable;
  const notice = useId();
  return (
    <div className="stu-claude">
      <div className="stu-actions">
        {claude.busy ? (
          <>
            <button type="button" className="stu-outline" onClick={claude.stop}>
              <Square size={14} /> Stop
            </button>
            <span className="stu-meta">Claude is writing…</span>
          </>
        ) : (
          <button
            type="button"
            className="stu-btn"
            aria-describedby={notice}
            disabled={!!reason}
            onClick={onStart}
          >
            <Sparkles size={15} /> {label}
          </button>
        )}
      </div>
      <small id={notice}>{reason || sends}</small>
      <p role="status">{claude.note}</p>
    </div>
  );
}
