export const signatureNames = [
  "Cluely",
  "Interview Coder",
  "ParakeetAI",
  "Final Round AI",
  "LockedIn AI",
] as const;
export const probes = [
  "Walk me through a decision you personally made on that project.",
  "Which alternative did you try, and what result changed your mind?",
  "If the input grew tenfold, where would your solution break first?",
  "Show one example that would make your original approach fail.",
] as const;
export type Check = {
  schema: "tayo.checker.v1";
  platform: "Windows" | "macOS";
  at: string;
  matches: string[];
  observations?: { protectedWindows: number | null; virtualInputPresent: boolean | null };
};
export type Log = { at: string; text: string };
export type Room = {
  role: string;
  mode: "browser" | "desktop";
  stage: "invited" | "ready" | "live" | "closed";
  consent: boolean;
  check: Check | null;
  log: Log[];
  expires: number;
};
export type Action =
  | { type: "consent" | "start" | "end" }
  | { type: "check"; report: unknown }
  | { type: "probe"; index: number };
export type Actor = "host" | "candidate";

export function newRoom(
  role: string,
  mode: Room["mode"],
  time = Date.now(),
): Room {
  return {
    role: role.trim().slice(0, 100) || "Technical interview",
    mode,
    stage: "invited",
    consent: false,
    check: null,
    log: [{ at: new Date(time).toISOString(), text: "Session created" }],
    expires: time + 7 * 86400000,
  };
}
export function readCheck(input: unknown, now = Date.now()): Check {
  if (!input || typeof input !== "object")
    throw new Error("Choose a Tayo checker JSON report.");
  const r = input as Partial<Check>;
  const at = Date.parse(r.at || "");
  if (
    r.schema !== "tayo.checker.v1" ||
    !["Windows", "macOS"].includes(r.platform || "") ||
    !Number.isFinite(at) ||
    now - at > 300000 ||
    at > now + 30000 ||
    !Array.isArray(r.matches) ||
    r.matches.length > signatureNames.length ||
    !r.matches.every((m) => signatureNames.some((n) => n === m))
  ) {
    throw new Error(
      "Export a fresh report from the Tayo checker. Reports are valid for five minutes.",
    );
  }
  let observations: Check["observations"];
  if (r.observations !== undefined) {
    const obs = r.observations;
    if (!obs || typeof obs !== "object" ||
        !(obs.protectedWindows === null || (Number.isSafeInteger(obs.protectedWindows) && obs.protectedWindows >= 0 && obs.protectedWindows <= 100000)) ||
        !(obs.virtualInputPresent === null || typeof obs.virtualInputPresent === "boolean")) {
      throw new Error("The optional desktop observations could not be read.");
    }
    observations = {protectedWindows: obs.protectedWindows, virtualInputPresent: obs.virtualInputPresent};
  }
  return {
    schema: "tayo.checker.v1",
    platform: r.platform!,
    at: new Date(at).toISOString(),
    matches: [...new Set(r.matches)],
    ...(observations ? {observations} : {}),
  };
}
export function observationSummary(obs: NonNullable<Check["observations"]>) {
  const windows = obs.protectedWindows === null ? "unavailable" : String(obs.protectedWindows);
  const audio = obs.virtualInputPresent === null ? "unavailable" : obs.virtualInputPresent ? "present" : "none recognized";
  return "OS observations · Capture-restricted windows reported: " + windows + ". Virtual audio input: " + audio + ".";
}
export function transition(
  room: Room,
  actor: Actor,
  act: Action,
  now = Date.now(),
): Room {
  if (now >= room.expires || room.stage === "closed")
    throw new Error("This session is closed.");
  let result = { ...room };
  let text: string;
  switch (act.type) {
    case "consent":
      if (actor !== "candidate" || room.consent)
        throw new Error("Candidate consent is required once.");
      result = {
        ...result,
        consent: true,
        stage: room.mode === "browser" ? "ready" : "invited",
      };
      // The number names the notice shown on the Shield page. Raise it when that notice changes in
      // substance. Version 2 says that only the interviewer can delete a shared room.
      text = "Candidate agreed to the session notice, version 2";
      break;
    case "check": {
      if (actor !== "candidate" || !room.consent || room.mode !== "desktop")
        throw new Error("Desktop preflight needs candidate consent.");
      const check = readCheck(act.report, now);
      if (room.check && Date.parse(check.at) <= Date.parse(room.check.at))
        throw new Error("Use a newer report.");
      result.check = check;
      result.stage =
        room.stage === "live"
          ? "live"
          : check.matches.length
            ? "invited"
            : "ready";
      text = check.matches.length
        ? "Candidate report lists " + check.matches.join(", ")
        : "Candidate report has no listed app matches";
      if (check.observations) text += ". " + observationSummary(check.observations);
      break;
    }
    case "start":
      if (actor !== "host" || !room.consent || room.stage !== "ready")
        throw new Error("Complete candidate preflight first.");
      if (
        room.mode === "desktop" &&
        (!room.check ||
          room.check.matches.length ||
          !readCheck(room.check, now))
      )
        throw new Error("A fresh clear preflight is required.");
      result.stage = "live";
      text = "Interviewer started the session";
      break;
    case "probe":
      if (
        actor !== "host" ||
        room.stage !== "live" ||
        !Number.isInteger(act.index) ||
        !probes[act.index]
      )
        throw new Error("Choose an interview prompt during a live session.");
      text = "Follow-up asked · " + probes[act.index];
      break;
    case "end":
      if (actor !== "host" || room.stage !== "live")
        throw new Error("Only the interviewer can close a live session.");
      result.stage = "closed";
      text = "Interviewer closed the session";
      break;
    default:
      throw new Error("Unknown session action.");
  }
  if (room.log.length >= 200 && act.type !== "end")
    throw new Error("This session reached its event limit. Please close it.");
  return {
    ...result,
    log: [...room.log, { at: new Date(now).toISOString(), text }],
  };
}
export function reportText(room: Room) {
  return [
    "TAYO / INTERVIEWSHIELD",
    room.role,
    "Session: " + room.stage,
    "Preflight: " + room.mode,
    // The report is a file from the candidate's own device with no signature, and the record says so.
    "Evidence: " +
      (room.check
        ? "candidate-supplied app-name report (" +
          room.check.platform +
          "), self-reported and not signed"
        : "session workflow only"),
    "Review the original answers and allow the candidate to explain any flag.",
    "",
    ...room.log.map((e) => e.at + "   " + e.text),
    "",
    "Access expires " + new Date(room.expires).toISOString(),
  ].join("\n");
}
