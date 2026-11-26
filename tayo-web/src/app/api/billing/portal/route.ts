import { accountFailure, requireAccount } from "@/lib/account/server";
import { portal } from "@/lib/account/billing";
export async function POST(request: Request) {
  try {
    const user = await requireAccount(request);
    return Response.json({url: await portal(user.uid)}, {headers: {"Cache-Control":"no-store"}});
  } catch (error) { return accountFailure(error); }
}
