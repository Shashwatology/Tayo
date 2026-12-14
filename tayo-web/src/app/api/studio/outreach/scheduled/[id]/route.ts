import { accountFailure } from "@/lib/account/server";
import { outreachId } from "@/lib/mail/scheduled-message";
import { cancelOutreach, outreachAccount, outreachResponse } from "@/lib/mail/scheduled-outreach";

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { uid } = await outreachAccount(request);
    const { id } = await params;
    if (!outreachId.test(id)) return outreachResponse({ error: "No scheduled message was found." }, 404);
    return outreachResponse({ message: await cancelOutreach(uid, id.toLowerCase()) });
  } catch (error) {
    return accountFailure(error);
  }
}
