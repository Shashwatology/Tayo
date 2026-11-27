import { accountFailure } from "@/lib/account/server";
import { closeSession, openSession } from "@/lib/account/session";

const done = () => Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  try {
    await openSession(request);
    return done();
  } catch (error) {
    return accountFailure(error);
  }
}

export async function DELETE() {
  await closeSession();
  return done();
}
