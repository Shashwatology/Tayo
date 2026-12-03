import { accountFailure } from "@/lib/account/server";
import { InputError, readJson } from "@/lib/ai/tasks";
import { readScheduledDraft } from "@/lib/mail/scheduled-message";
import {
  listOutreach, outreachAccount, outreachEnabled, outreachResponse, scheduleOutreach,
} from "@/lib/mail/scheduled-outreach";

export async function GET(request: Request) {
  try {
    const { uid } = await outreachAccount(request);
    return outreachResponse({ enabled: outreachEnabled(uid), messages: await listOutreach(uid) });
  } catch (error) {
    return accountFailure(error);
  }
}

export async function POST(request: Request) {
  try {
    const { uid, email } = await outreachAccount(request);
    const draft = readScheduledDraft(await readJson(request, 100_000));
    if (!draft) return outreachResponse({ error: "Enter one recipient, a subject, a message and a valid send time." }, 400);
    return outreachResponse({ message: await scheduleOutreach(uid, email, draft) }, 201);
  } catch (error) {
    return error instanceof InputError
      ? outreachResponse({ error: error.message }, error.status)
      : accountFailure(error);
  }
}
