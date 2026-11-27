import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { accountFailure, requireAccount } from "@/lib/account/server";
import {
  buildRequest,
  claudeFailure,
  failure,
  hasKey,
  inputFailure,
  notConfigured,
  readJson,
  readTailored,
  stopOutcome,
  type Brief,
  type Task,
} from "./tasks";
import { encodeEvent, type StreamEvent } from "./wire";

let cached: Anthropic | undefined;
function client() {
  // No automatic retries: a retry after a 429 waits out retry-after, which can
  // outlast the routes' 60 seconds. The person sees the failure and can retry.
  cached ??= new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY?.trim(),
    maxRetries: 0,
    timeout: 20_000,
  });
  return cached;
}
export const claudeConfigured = () => hasKey(process.env);

export async function admit<T>(
  request: Request,
  read: (body: unknown) => T,
): Promise<T | Response> {
  if (!claudeConfigured()) return notConfigured();
  try {
    await requireAccount(request);
  } catch (error) {
    return accountFailure(error);
  }
  try {
    return read(await readJson(request));
  } catch (error) {
    return inputFailure(error);
  }
}

// Logs carry counts and identifiers only, never résumé, job or draft text.
function logFailure(task: Task, error: unknown) {
  if (error instanceof Anthropic.APIUserAbortError) return;
  const api = error instanceof Anthropic.APIError ? error : undefined;
  console.error("Claude request failed", {
    task,
    code: claudeFailure(error).code,
    status: api?.status,
    type: api?.type,
    requestId: api?.requestID,
  });
}
function logUsage(task: Task, message: Anthropic.Beta.BetaMessage) {
  console.info("Claude request finished", {
    task,
    model: message.model,
    stop: message.stop_reason,
    input: message.usage.input_tokens,
    cacheRead: message.usage.cache_read_input_tokens,
    cacheWrite: message.usage.cache_creation_input_tokens,
    output: message.usage.output_tokens,
  });
}

const refused = "Claude declined to write this one.";
const stopped = "Claude stopped before finishing.";

export async function streamReply(
  task: Task,
  brief: Brief & { name?: string },
  signal: AbortSignal,
) {
  const stream = client().beta.messages.stream(buildRequest(task, brief), {
    signal,
  });
  const encoder = new TextEncoder();
  let open = true;
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (event: StreamEvent) => {
        if (open) controller.enqueue(encoder.encode(encodeEvent(event)));
      };
      stream.on("text", (text) => send({ type: "text", text }));
      void (async () => {
        try {
          const message = await stream.finalMessage();
          logUsage(task, message);
          const outcome = stopOutcome(message.stop_reason);
          if (outcome === "refused") send({ type: "error", error: refused });
          else if (outcome === "incomplete")
            send({ type: "error", error: stopped });
          else send({ type: "done", truncated: outcome === "truncated" });
        } catch (error) {
          logFailure(task, error);
          send({ type: "error", error: claudeFailure(error).error });
        } finally {
          if (open) controller.close();
          open = false;
        }
      })();
    },
    cancel() {
      open = false;
      stream.abort();
    },
  });
  try {
    await stream.withResponse();
  } catch (error) {
    const { status, code, error: message } = claudeFailure(error);
    return failure(status, code, message);
  }
  return new Response(body, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}

export async function tailorReply(brief: Brief, signal: AbortSignal) {
  let message: Anthropic.Beta.BetaMessage;
  try {
    message = await client()
      .beta.messages.stream(buildRequest("tailor", brief), { signal })
      .finalMessage();
  } catch (error) {
    logFailure("tailor", error);
    const { status, code, error: text } = claudeFailure(error);
    return failure(status, code, text);
  }
  logUsage("tailor", message);
  const outcome = stopOutcome(message.stop_reason);
  if (outcome === "refused") return failure(422, "claude_refused", refused);
  if (outcome === "truncated")
    return failure(
      502,
      "claude_truncated",
      "Claude ran out of room before finishing. Try again.",
    );
  if (outcome === "incomplete")
    return failure(502, "claude_incomplete", stopped + " Try again.");
  try {
    const text = message.content
      .flatMap((block) => (block.type === "text" ? [block.text] : []))
      .join("");
    return Response.json(readTailored(text, brief.resume), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return failure(
      502,
      "claude_unreadable",
      "Claude’s reply could not be read. Try again.",
    );
  }
}
