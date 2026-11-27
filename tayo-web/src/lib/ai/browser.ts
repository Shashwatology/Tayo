"use client";

import { accountHeaders, friendlyAccountError } from "@/lib/account/client";
import {
  isTailored,
  readStream,
  StreamError,
  type DraftKind,
  type JobBrief,
  type Tailored,
} from "./wire";

export class ClaudeError extends Error {}
type Brief = { resume: string; job: JobBrief };

async function post(path: string, body: unknown, signal: AbortSignal) {
  let headers;
  try {
    headers = await accountHeaders();
  } catch (error) {
    throw new ClaudeError(friendlyAccountError(error));
  }
  let response: Response;
  try {
    response = await fetch("/api/studio/ai/" + path, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new ClaudeError("The connection was interrupted.");
  }
  if (response.ok) return response;
  const data: unknown = await response.json().catch(() => null);
  const message =
    data && typeof data === "object" && "error" in data ? data.error : "";
  throw new ClaudeError(
    typeof message === "string" && message
      ? message
      : "Claude could not be reached.",
  );
}

export async function writeWithClaude(
  request:
    | { path: "draft"; body: Brief & { kind: DraftKind; name: string } }
    | { path: "prep"; body: Brief },
  onText: (text: string) => void,
  signal: AbortSignal,
) {
  const response = await post(request.path, request.body, signal);
  try {
    if (!response.body) throw new StreamError("Claude sent an empty reply.");
    return await readStream(response.body, onText);
  } catch (error) {
    if (signal.aborted) throw error;
    throw new ClaudeError(
      error instanceof StreamError
        ? error.message
        : "The connection was interrupted.",
    );
  }
}

export async function tailorWithClaude(
  body: Brief,
  signal: AbortSignal,
): Promise<Tailored> {
  const response = await post("tailor", body, signal);
  const data: unknown = await response.json().catch(() => null);
  if (!isTailored(data))
    throw new ClaudeError("Claude’s reply could not be read.");
  return data;
}
