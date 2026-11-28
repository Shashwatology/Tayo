import "server-only";
import { accountBook } from "./book";
import {
  remindDue,
  resumeAdded,
  sheetAllowed,
  signedIn,
  welcomed,
  type Person,
  type ReminderRun,
} from "./journal";
import {
  reminderLetter,
  sheetLetter,
  welcomeLetter,
  type SheetNumbers,
} from "./letters";
import { MailError, mailConfigured, post } from "./post";
import { reminderMinutes, seenAt, siteOrigin, validAddress } from "./settings";

export type { Person } from "./journal";

/** The verified person behind a Firebase token, or null when the token carries no address Tayo may write to. */
export function personFrom(claims: {
  uid: string;
  email?: string;
  email_verified?: boolean;
  name?: unknown;
}): Person | null {
  if (!claims.email_verified || !validAddress(claims.email)) return null;
  const name = typeof claims.name === "string" ? claims.name : "";
  return {
    uid: claims.uid,
    email: claims.email,
    name: name.replace(/\s+/g, " ").trim().slice(0, 120),
  };
}

export const originOf = (request: Request) =>
  siteOrigin(
    seenAt(
      request.url,
      request.headers.get("x-forwarded-host") ?? request.headers.get("host"),
      request.headers.get("x-forwarded-proto"),
    ),
  );

// Logs carry the kind of letter and a short code. Never an address, a name or a letter's text.
function logFailure(step: string, error: unknown) {
  const code =
    error instanceof MailError
      ? error.code
      : typeof error === "object" && error && "code" in error
        ? String(error.code)
        : "unknown";
  console.error("Tayo mail step failed", { step, code });
}

/** After a sign-in: remember the account and, the first time, send the welcome letter. Never throws. */
export async function welcome(who: Person, origin: string) {
  try {
    const book = await accountBook();
    const minutes = reminderMinutes();
    const { welcome: send } = await signedIn(book, who, Date.now(), minutes);
    if (!send || !mailConfigured()) return;
    await post({
      to: who.email,
      kind: "welcome",
      letter: welcomeLetter({ name: who.name, origin, reminderMinutes: minutes }),
    });
    await welcomed(book, who.uid, Date.now());
  } catch (error) {
    logFailure("welcome", error);
  }
}

/** The account now has a résumé in its studio, so it no longer needs the reminder. Never throws. */
export async function noteResume(who: Person) {
  try {
    return await resumeAdded(await accountBook(), who, Date.now());
  } catch (error) {
    logFailure("resume", error);
    return false;
  }
}

/** Sends the one résumé reminder to every account that is due. Called by a scheduler. */
export async function runReminders(origin: string): Promise<ReminderRun & { mail: boolean }> {
  if (!mailConfigured())
    return { due: 0, sent: 0, failed: 0, skipped: 0, mail: false };
  const book = await accountBook();
  const run = await remindDue(
    book,
    async ({ email, name }) => {
      try {
        await post({
          to: email,
          kind: "reminder",
          letter: reminderLetter({ name, origin }),
        });
      } catch (error) {
        logFailure("reminder", error);
        throw error;
      }
    },
    Date.now(),
  );
  return { ...run, mail: true };
}

export type SheetDelivery =
  /** In the person's inbox. */
  | "sent"
  /** This deployment has no mail account. */
  | "off"
  /** One was mailed moments ago, or today's allowance is used. */
  | "limited"
  /** The mail server refused or could not be reached. */
  | "failed";

export type SheetFile = { fileName: string; bytes: Buffer };

/** Mails a company sheet to the account that asked for it, as an attachment. Never throws. */
export async function mailSheet(
  who: Person,
  origin: string,
  file: SheetFile,
  numbers: SheetNumbers,
): Promise<SheetDelivery> {
  if (!mailConfigured()) return "off";
  try {
    if (!(await sheetAllowed(await accountBook(), who, Date.now())))
      return "limited";
    await post({
      to: who.email,
      kind: "sheet",
      letter: sheetLetter({ name: who.name, origin, fileName: file.fileName, ...numbers }),
      attachments: [
        {
          filename: file.fileName,
          content: file.bytes,
          contentType:
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        },
      ],
    });
    return "sent";
  } catch (error) {
    logFailure("sheet", error);
    return "failed";
  }
}
