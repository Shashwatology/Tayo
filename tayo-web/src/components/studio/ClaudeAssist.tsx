"use client";
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { Sparkles, Square } from "lucide-react";
import { firebaseReady, useTayoAccount } from "@/lib/account/client";
import { ClaudeError } from "@/lib/ai/browser";

/**
 * Whether this deployment requires sign-in: the server's answer, passed down by Studio.
 * It does so exactly where sign-in is fully set up, which Claude's routes also need to verify an account.
 */
export const StudioAccess = createContext({ gated: false, claudeProblem: "" });

export function useClaude(fallback: string) {
  const { gated, claudeProblem } = useContext(StudioAccess);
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
    blocked: !gated
      ? "Claude needs sign-in, which is " +
        (firebaseReady ? "only partly" : "not") +
        " set up on this deployment."
      : loading
        ? "Checking your account…"
        : user
          ? claudeProblem
          : "Sign in to write with Claude.",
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
