"use client";
import { useId, useSyncExternalStore } from "react";
import { Download, FileSpreadsheet, Mail } from "lucide-react";
import { accountHeaders, friendlyAccountError } from "@/lib/account/client";
import { boards, safeUrl } from "@/lib/studio/model";
import type { SheetNumbers } from "@/lib/mail/letters";

/** What leaves the browser for the sheet: a name, a target role and names of skills and fields. Never the résumé text. */
export type SheetRequest = {
  name: string;
  target: string;
  skills: string[];
  tracks: string[];
};
export type SheetAccount = { uid: string; email: string } | null;
type Delivery = "sent" | "off" | "limited" | "failed" | "guest" | "skipped";
type Answer = {
  fileName: string;
  file: string;
  numbers: SheetNumbers;
  delivery: Delivery;
};
type State =
  | { phase: "idle" }
  | { phase: "reading" }
  | { phase: "ready"; answer: Answer; email: string }
  | { phase: "failed"; message: string };
type Options = { resend?: boolean; noteResume?: boolean };

const employerBoards = Object.values(boards).filter((board) =>
  ["greenhouse", "lever", "ashby"].includes(board.type),
).length;
const deliveries: readonly string[] = [
  "sent",
  "off",
  "limited",
  "failed",
  "guest",
  "skipped",
];
const xlsx =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

function isAnswer(value: unknown): value is Answer {
  if (!value || typeof value !== "object") return false;
  const { fileName, file, numbers, delivery } = value as Record<string, unknown>;
  if (
    typeof fileName !== "string" ||
    !/^[\w.-]{1,80}\.xlsx$/.test(fileName) ||
    typeof file !== "string" ||
    typeof delivery !== "string" ||
    !deliveries.includes(delivery) ||
    !numbers ||
    typeof numbers !== "object"
  )
    return false;
  const facts = numbers as Record<string, unknown>;
  return (
    typeof facts.target === "string" &&
    ["readAt", "boardsRead", "boardsMissed", "companies", "openings", "matching"].every(
      (key) => typeof facts[key] === "number" && Number.isFinite(facts[key]),
    ) &&
    Array.isArray(facts.top) &&
    facts.top.every(
      (item) =>
        !!item &&
        typeof item === "object" &&
        ["company", "role", "location", "url"].every(
          (key) => typeof (item as Record<string, unknown>)[key] === "string",
        ),
    )
  );
}

// The sheet outlives the career map tab: leaving the tab and coming back shows the same reading.
const idle: State = { phase: "idle" };
let owner = "";
let state: State = idle;
let last: { request: SheetRequest; options: Options } | null = null;
let running: AbortController | null = null;
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
function show(next: State) {
  state = next;
  for (const listener of listeners) listener();
}

const mailedKey = (uid: string) => "tayo.sheet.mailed." + uid;
function mailedBefore(uid: string) {
  try {
    return sessionStorage.getItem(mailedKey(uid)) === "1";
  } catch {
    return false;
  }
}
function rememberMailed(uid: string) {
  try {
    sessionStorage.setItem(mailedKey(uid), "1");
  } catch {}
}

async function prepare(
  scope: string,
  account: SheetAccount,
  request: SheetRequest,
  options: Options = {},
) {
  running?.abort();
  const controller = new AbortController();
  running = controller;
  owner = scope;
  last = { request, options };
  show({ phase: "reading" });
  const current = () => running === controller;
  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (account) {
      let signedIn: { Authorization: string };
      try {
        signedIn = await accountHeaders();
      } catch (error) {
        if (current()) show({ phase: "failed", message: friendlyAccountError(error) });
        return;
      }
      Object.assign(headers, signedIn);
      // Tells Tayo this account has a résumé now, so no reminder is sent. Only that fact is sent.
      if (options.noteResume)
        void fetch("/api/account/resume", {
          method: "POST",
          headers: signedIn,
          cache: "no-store",
        }).catch(() => undefined);
    }
    // Mailed once for each account in this tab. After that a person asks for it.
    const mail = account
      ? options.resend === true || !mailedBefore(account.uid)
      : true;
    const response = await fetch("/api/studio/sheet", {
      method: "POST",
      headers,
      body: JSON.stringify({ ...request, mail }),
      signal: controller.signal,
      cache: "no-store",
    });
    const data: unknown = await response.json().catch(() => null);
    if (!current()) return;
    if (!response.ok || !isAnswer(data)) {
      const reason =
        data && typeof data === "object" && "error" in data ? data.error : "";
      show({
        phase: "failed",
        message:
          typeof reason === "string" && reason
            ? reason
            : "The company sheet could not be prepared. Try again.",
      });
      return;
    }
    if (account && data.delivery === "sent") rememberMailed(account.uid);
    show({ phase: "ready", answer: data, email: account?.email ?? "" });
  } catch {
    if (current() && !controller.signal.aborted)
      show({
        phase: "failed",
        message: "The connection was interrupted. Try again.",
      });
  } finally {
    if (current()) running = null;
  }
}

export function useCompanySheet(account: SheetAccount) {
  const scope = account?.uid ?? "guest";
  const current = useSyncExternalStore(
    subscribe,
    () => (owner === scope ? state : idle),
    () => idle,
  );
  return {
    state: current,
    prepare: (request: SheetRequest, options?: Options) =>
      void prepare(scope, account, request, options),
    resend: () => {
      if (last) void prepare(scope, account, last.request, { resend: true });
    },
    retry: () => {
      if (last) void prepare(scope, account, last.request, last.options);
    },
  };
}

function save(answer: Answer) {
  const bytes = Uint8Array.from(atob(answer.file), (char) => char.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: xlsx }));
  const link = document.createElement("a");
  link.href = url;
  link.download = answer.fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function deliveryLine(delivery: Delivery, email: string) {
  if (delivery === "sent")
    return email ? "Emailed to " + email + "." : "Emailed to your account.";
  if (delivery === "off")
    return "Mail is not set up on this site, so the sheet is here to download.";
  if (delivery === "limited")
    return "The email limit has been reached. This sheet is here to download.";
  if (delivery === "failed")
    return "The email could not be sent. The sheet is here to download.";
  if (delivery === "guest")
    return "Sign-in is not set up on this site, so the sheet is here to download.";
  return "";
}

const count = (value: number) => value.toLocaleString("en-IN");

export function CompanySheet({
  sheet,
  hasResume,
  onPrepare,
}: {
  sheet: ReturnType<typeof useCompanySheet>;
  hasResume: boolean;
  onPrepare: () => void;
}) {
  const heading = useId();
  const { state } = sheet;
  if (state.phase === "idle" && !hasResume) return null;
  return (
    <section className="stu-panel stu-sheet" aria-labelledby={heading}>
      <div className="stu-panel-title">
        <h2 id={heading}>Company sheet</h2>
        <FileSpreadsheet aria-hidden="true" />
      </div>
      {state.phase === "idle" && (
        <>
          <p>
            An Excel file of the employers with open roles that fit your target
            role and résumé skills, read from their public job boards.
          </p>
          <button type="button" className="stu-outline" onClick={onPrepare}>
            Prepare company sheet
          </button>
        </>
      )}
      {state.phase === "reading" && (
        <p role="status">Reading {employerBoards} employer job boards…</p>
      )}
      {state.phase === "failed" && (
        <>
          <p role="alert">{state.message}</p>
          <button type="button" className="stu-outline" onClick={sheet.retry}>
            Retry
          </button>
        </>
      )}
      {state.phase === "ready" && (
        <Ready
          answer={state.answer}
          email={state.email}
          resend={sheet.resend}
        />
      )}
    </section>
  );
}

function Ready({
  answer,
  email,
  resend,
}: {
  answer: Answer;
  email: string;
  resend: () => void;
}) {
  const { numbers, delivery } = answer;
  const line = deliveryLine(delivery, email);
  const canEmail =
    !!email && ["skipped", "limited", "failed"].includes(delivery);
  return (
    <>
      <dl className="stu-sheet-facts">
        <div>
          <dt>Employers with matching roles</dt>
          <dd>{count(numbers.companies)}</dd>
        </div>
        <div>
          <dt>Open roles read</dt>
          <dd>{count(numbers.openings)}</dd>
        </div>
        <div>
          <dt>
            {numbers.target
              ? "Roles matching " + numbers.target
              : "Roles matching your résumé"}
          </dt>
          <dd>{count(numbers.matching)}</dd>
        </div>
        {numbers.boardsMissed > 0 && (
          <div>
            <dt>Boards not reached</dt>
            <dd>{count(numbers.boardsMissed)}</dd>
          </div>
        )}
      </dl>
      {numbers.top.length > 0 ? (
        <>
          <h3>Closest matches</h3>
          <ul className="stu-sheet-top">
            {numbers.top.map((item, index) => {
              const href = safeUrl(item.url);
              return (
                <li key={index + item.url}>
                  {href ? (
                    <a href={href} target="_blank" rel="noreferrer">
                      {item.role}
                    </a>
                  ) : (
                    <span>{item.role}</span>
                  )}
                  <span>
                    {item.company}
                    {item.location ? " · " + item.location : ""}
                  </span>
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <p>
          No open role matched this time. Try a broader target role, then build
          the map again.
        </p>
      )}
      <div className="stu-actions">
        <button type="button" className="stu-btn" onClick={() => save(answer)}>
          <Download size={15} /> Download company sheet (.xlsx)
        </button>
        {canEmail && (
          <button type="button" className="stu-outline" onClick={resend}>
            <Mail size={14} /> Email me this sheet
          </button>
        )}
      </div>
      {line && (
        <p className="stu-sheet-line" role="status">
          {line}
        </p>
      )}
      <p className="stu-sheet-note">
        Read from {count(numbers.boardsRead)} employers’ public job boards.
        Openings change daily, so open the posting before you apply. Tayo has
        not applied to anything and does not promise interviews or offers.
      </p>
    </>
  );
}
