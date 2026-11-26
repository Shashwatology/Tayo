import { monthlyPrice } from "@/lib/account/billing";
import { accountFailure } from "@/lib/account/server";
export async function GET() {
  try {
    const price = await monthlyPrice();
    return Response.json({unitAmount:price.unit_amount, currency:price.currency}, {
      headers:{"Cache-Control":"public, s-maxage=300, stale-while-revalidate=60"},
    });
  } catch (error) { return accountFailure(error); }
}
