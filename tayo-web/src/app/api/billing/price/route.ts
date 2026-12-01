import { monthlyPrice } from "@/lib/account/billing";
import { AccountError, accountFailure } from "@/lib/account/server";
/**
 * The price of Studio Plus, for the plans page.
 *
 * A deployment where billing is not set up yet (no Stripe key, no price, or a
 * price that is not live) is an expected state, so it answers 200 with
 * `configured: false` and the public page has nothing to report as an error.
 * Anything else that goes wrong, such as Stripe not answering, is still a 5xx.
 */
export async function GET() {
  try {
    const price = await monthlyPrice();
    return Response.json({configured:true, unitAmount:price.unit_amount, currency:price.currency}, {
      headers:{"Cache-Control":"public, s-maxage=300, stale-while-revalidate=60"},
    });
  } catch (error) {
    if (error instanceof AccountError && error.status === 503) {
      return Response.json({configured:false, reason:error.message}, {headers:{"Cache-Control":"no-store"}});
    }
    return accountFailure(error);
  }
}
