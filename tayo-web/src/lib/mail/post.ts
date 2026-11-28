import "server-only";
import { createTransport } from "nodemailer";
import type { Letter } from "./letters";
import { mailSettings, validAddress, type MailSettings } from "./settings";

export type Attachment = { filename: string; content: Buffer; contentType: string };
export type Outgoing = {
  to: string;
  kind: "welcome" | "reminder" | "sheet";
  letter: Letter;
  attachments?: Attachment[];
};

/** A failed send, reduced to a short code that is safe to log. */
export class MailError extends Error {
  constructor(readonly code: string) {
    super("The letter could not be sent (" + code + ").");
  }
}

export const mailConfigured = () => mailSettings() !== null;

type Transport = ReturnType<typeof createTransport>;
let open: { key: string; transport: Transport } | undefined;

function transportFor(settings: MailSettings) {
  const key = JSON.stringify([
    settings.host,
    settings.port,
    settings.secure,
    settings.user,
    settings.pass.length,
  ]);
  if (open?.key === key) return open.transport;
  open?.transport.close();
  const transport = createTransport({
    host: settings.host,
    port: settings.port,
    secure: settings.secure,
    requireTLS: settings.requireTLS,
    auth: { user: settings.user, pass: settings.pass },
    // A serverless request must not hang on a silent mail server.
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  open = { key, transport };
  return transport;
}

function codeOf(error: unknown) {
  if (typeof error !== "object" || !error) return "unknown";
  const { code, responseCode } = error as { code?: unknown; responseCode?: unknown };
  return [code, responseCode].filter((part) => typeof part === "string" || typeof part === "number").join("/") || "unknown";
}

/** Sends one letter over SMTP. Resolves with the message id the server accepted it under. */
export async function post(message: Outgoing): Promise<string> {
  const settings = mailSettings();
  if (!settings) throw new MailError("not_configured");
  if (!validAddress(message.to)) throw new MailError("bad_recipient");
  try {
    const info = await transportFor(settings).sendMail({
      from: settings.from,
      to: message.to,
      replyTo: settings.replyTo,
      subject: message.letter.subject,
      text: message.letter.text,
      html: message.letter.html,
      attachments: message.attachments,
      headers: {
        "X-Tayo-Letter": message.kind,
        // Stops out-of-office replies and other automatic answers.
        "Auto-Submitted": "auto-generated",
        "X-Auto-Response-Suppress": "All",
      },
    });
    if (!info.accepted?.length) throw new MailError("not_accepted");
    console.info("Tayo letter sent", { kind: message.kind, id: info.messageId });
    return String(info.messageId);
  } catch (error) {
    if (error instanceof MailError) throw error;
    throw new MailError(codeOf(error));
  }
}
