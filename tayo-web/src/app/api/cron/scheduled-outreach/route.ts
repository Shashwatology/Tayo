import { runScheduledOutreach, outreachResponse } from "@/lib/mail/scheduled-outreach";
import { schedulerAllowed } from "@/lib/mail/settings";

export const maxDuration = 60;

export async function POST(request: Request) {
  if (!schedulerAllowed(request.headers.get("authorization")))
    return outreachResponse({ error: "Not allowed." }, 401);
  try {
    return outreachResponse(await runScheduledOutreach());
  } catch {
    console.error("Tayo scheduled outreach could not run.");
    return outreachResponse({ error: "The outreach scheduler could not run." }, 503);
  }
}
