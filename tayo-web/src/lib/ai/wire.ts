export type DraftKind = "cover" | "referral" | "follow-up";
export type JobBrief = {
  role: string;
  company: string;
  location: string;
  description: string;
};
export type TailoredBullet = { text: string; sources: string[] };
export type Tailored = {
  summary: string;
  bullets: TailoredBullet[];
  gaps: string[];
  dropped: number;
};
export type StreamEvent =
  | { type: "text"; text: string }
  | { type: "done"; truncated: boolean }
  | { type: "error"; error: string };

export class StreamError extends Error {}

export function encodeEvent(event: StreamEvent) {
  return JSON.stringify(event) + "\n";
}

/**
 * What to tell the person when a route answers no. The routes send a plain sentence, such as the
 * daily limit with the time it starts again, and the page shows it as it is. Anything else, for
 * example an error page from a proxy, becomes a general line.
 */
export async function refusalMessage(response: Response) {
  const data: unknown = await response.json().catch(() => null);
  const message =
    data && typeof data === "object" && "error" in data ? data.error : "";
  return typeof message === "string" && message
    ? message
    : "Claude could not be reached.";
}

function parseEvent(line: string): StreamEvent {
  try {
    const event: unknown = JSON.parse(line);
    if (event && typeof event === "object") {
      const { type, text, truncated, error } = event as Record<string, unknown>;
      if (type === "text" && typeof text === "string") return { type, text };
      if (type === "done" && typeof truncated === "boolean")
        return { type, truncated };
      if (type === "error" && typeof error === "string") return { type, error };
    }
  } catch {}
  throw new StreamError("Claude’s reply could not be read.");
}

export async function readStream(
  body: ReadableStream<Uint8Array>,
  onText: (text: string) => void,
) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  let text = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      pending += done
        ? decoder.decode()
        : decoder.decode(value, { stream: true });
      const lines = pending.split("\n");
      pending = lines.pop() ?? "";
      const before = text.length;
      let end: { truncated: boolean } | undefined;
      for (const line of lines) {
        if (!line.trim()) continue;
        const event = parseEvent(line);
        if (event.type === "error") throw new StreamError(event.error);
        if (event.type === "done") {
          end = { truncated: event.truncated };
          break;
        }
        text += event.text;
      }
      if (text.length > before) onText(text);
      if (end) return { text, ...end };
      if (done) break;
    }
  } finally {
    void reader.cancel().catch(() => undefined);
  }
  throw new StreamError("The connection ended before Claude finished.");
}

export function isTailored(value: unknown): value is Tailored {
  if (!value || typeof value !== "object") return false;
  const { summary, bullets, gaps, dropped } = value as Record<string, unknown>;
  const strings = (list: unknown) =>
    Array.isArray(list) && list.every((item) => typeof item === "string");
  return (
    typeof summary === "string" &&
    typeof dropped === "number" &&
    strings(gaps) &&
    Array.isArray(bullets) &&
    bullets.every(
      (bullet) =>
        !!bullet &&
        typeof bullet === "object" &&
        typeof (bullet as TailoredBullet).text === "string" &&
        strings((bullet as TailoredBullet).sources),
    )
  );
}
