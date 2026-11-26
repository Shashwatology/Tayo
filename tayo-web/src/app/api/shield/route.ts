import { accountFailure } from "@/lib/account/server";
import { createSession } from "@/lib/shield/server";
export async function POST(request: Request) {
  try {
    return await createSession(request);
  } catch (error) {
    return accountFailure(error);
  }
}
