import { originOf, runReminders } from "@/lib/mail/journey";
import { schedulerAllowed } from "@/lib/mail/settings";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "no-store" };

/** Sends the one résumé reminder to accounts that are due. Only a scheduler holding CRON_SECRET may call it. */
async function run(request: Request) {
  if (!schedulerAllowed(request.headers.get("authorization")))
    return Response.json({ error: "Not allowed." }, { status: 401, headers });
  try {
    return Response.json(await runReminders(originOf(request)), { headers });
  } catch (error) {
    const code = typeof error === "object" && error && "code" in error ? String(error.code) : "unknown";
    console.error("Tayo reminders could not run", { code });
    return Response.json({ error: "The reminders could not run." }, { status: 503, headers });
  }
}

export const GET = run;
export const POST = run;
