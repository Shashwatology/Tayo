import { accountFailure } from "@/lib/account/server";
import { serveSession } from "@/lib/shield/server";
type Context = { params: Promise<{ id: string }> };
async function handle(
  request: Request,
  context: Context,
  action: "read" | "change" | "delete",
) {
  try {
    return await serveSession(request, (await context.params).id, action);
  } catch (error) {
    return accountFailure(error);
  }
}
export const GET = (r: Request, c: Context) => handle(r, c, "read");
export const PATCH = (r: Request, c: Context) => handle(r, c, "change");
export const DELETE = (r: Request, c: Context) => handle(r, c, "delete");
