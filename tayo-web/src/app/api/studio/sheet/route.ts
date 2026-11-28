import { signInConfigured } from "@/lib/account/gate";
import { accountFailure, requireAccount } from "@/lib/account/server";
import { failure, inputFailure, readJson } from "@/lib/ai/tasks";
import {
  mailSheet,
  noteResume,
  originOf,
  personFrom,
  type Person,
  type SheetDelivery,
} from "@/lib/mail/journey";
import { readEmployerBoards } from "@/lib/studio/boards";
import {
  AskError,
  buildSheet,
  readAsk,
  sheetFileName,
  writeWorkbook,
  type SheetAsk,
} from "@/lib/studio/sheet";

// Reading every employer board takes up to twenty seconds, and the mail follows.
export const maxDuration = 60;

/** `guest`: this deployment has no sign-in, so there is nobody to write to. `skipped`: the browser did not ask for mail. */
type AnswerDelivery = SheetDelivery | "guest" | "skipped";

const noStore = { "Cache-Control": "no-store" };

/**
 * Builds the company sheet for one person and, when asked, mails it to the account that is signed in.
 * The browser sends a name, a target role and the names of skills and fields. The résumé text never arrives here.
 */
export async function POST(request: Request) {
  const started = Date.now();
  const gated = signInConfigured();
  let person: Person | null = null;
  if (gated) {
    try {
      person = personFrom(await requireAccount(request));
    } catch (error) {
      return accountFailure(error);
    }
  }
  let ask: SheetAsk;
  try {
    ask = readAsk(await readJson(request, 16_384));
  } catch (error) {
    return error instanceof AskError
      ? failure(error.status, "invalid_request", error.message)
      : inputFailure(error);
  }
  const readings = await readEmployerBoards();
  if (!readings.some((reading) => reading.openings)) {
    console.error("Company sheet not built: no employer board answered");
    return Response.json(
      { error: "The employer job boards could not be reached. Try again in a minute." },
      { status: 502, headers: noStore },
    );
  }
  const sheet = buildSheet(ask, readings, Date.now());
  const bytes = await writeWorkbook(sheet);
  // A sheet is built from a résumé, so this account no longer needs the reminder, mailed or not.
  if (person) await noteResume(person);
  const fileName = sheetFileName(sheet.numbers.readAt);
  const delivery: AnswerDelivery = !gated
    ? "guest"
    : !ask.mail
      ? "skipped"
      : person
        ? await mailSheet(person, originOf(request), { fileName, bytes }, sheet.numbers)
        : "failed";
  // Counts only: never a name, a target or a skill.
  console.info("Company sheet built", {
    boardsRead: sheet.numbers.boardsRead,
    boardsMissed: sheet.numbers.boardsMissed,
    openings: sheet.numbers.openings,
    matching: sheet.numbers.matching,
    bytes: bytes.length,
    delivery,
    ms: Date.now() - started,
  });
  return Response.json(
    { fileName, file: bytes.toString("base64"), numbers: sheet.numbers, delivery },
    { headers: noStore },
  );
}
