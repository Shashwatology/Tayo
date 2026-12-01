import { accountFailure, requireAccount } from "@/lib/account/server";
import { noteResume, personFrom } from "@/lib/mail/journey";

/** The studio says this account now has a résumé. Only that fact arrives here, never the résumé. */
export async function POST(request: Request) {
  try {
    const person = personFrom(await requireAccount(request));
    if (person) await noteResume(person);
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return accountFailure(error);
  }
}
