import { after } from "next/server";
import { accountFailure } from "@/lib/account/server";
import { closeSession, openSession } from "@/lib/account/session";
import { originOf, personFrom, welcome } from "@/lib/mail/journey";

// Room for the welcome letter, which is sent after the response has gone out.
export const maxDuration = 30;

const done = () => Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  try {
    const person = personFrom(await openSession(request));
    if (person) {
      const origin = originOf(request);
      // After the response, so a slow mail server never holds up a sign-in.
      after(() => welcome(person, origin));
    }
    return done();
  } catch (error) {
    return accountFailure(error);
  }
}

export async function DELETE() {
  await closeSession();
  return done();
}
