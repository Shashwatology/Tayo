import { AccountError, accountFailure } from "@/lib/account/server";
import { applyEvent, stripeClient } from "@/lib/account/billing";

export async function POST(request: Request) {
  try {
    const signature = request.headers.get("stripe-signature");
    if (!signature) throw new AccountError(400, "Missing event signature.");
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!secret) throw new AccountError(503, "Billing events are awaiting activation.");
    const source = await request.text();
    const stripe = stripeClient();
    let event;
    try { event = stripe.webhooks.constructEvent(source, signature, secret); }
    catch { throw new AccountError(400, "Invalid event signature."); }
    await applyEvent(event);
    return Response.json({received:true});
  } catch (error) { return accountFailure(error); }
}
