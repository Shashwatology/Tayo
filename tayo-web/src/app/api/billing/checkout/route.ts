import { accountFailure, requireAccount } from "@/lib/account/server";
import { checkout } from "@/lib/account/billing";

export async function POST(request: Request) {
  try {
    const user = await requireAccount(request);
    return Response.json({url: await checkout(user.uid, user.email_verified ? user.email : undefined)}, {headers: {"Cache-Control":"no-store"}});
  } catch (error) { return accountFailure(error); }
}
