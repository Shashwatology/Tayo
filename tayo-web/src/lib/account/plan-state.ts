type Item = { id: string; price: { id: string; product: string | { id: string } } };
type Subscription = { id: string; status: string; items: { data: Item[]; has_more: boolean } };
type Plan = { product: string; prices: ReadonlySet<string> };

export async function summarizeSubscriptions(
  history: AsyncIterable<Subscription>, plan: Plan, remainingItems: (id: string, cursor: string) => AsyncIterable<Item>
) {
  const matches = ({price}: Item) => plan.prices.has(price.id) ||
    (typeof price.product === "string" ? price.product : price.product.id) === plan.product;
  let latest: string | undefined;
  let open: string | undefined;
  for await (const subscription of history) {
    const items = subscription.items;
    let relevant = items.data.some(matches);
    if (!relevant && items.has_more) {
      const last = items.data.at(-1);
      for await (const item of remainingItems(subscription.id, last?.id || "")) {
        if (matches(item)) { relevant = true; break; }
      }
    }
    if (!relevant) continue;
    const status = subscription.status;
    latest ??= status;
    if (status === "active" || status === "trialing") {
      return {plan:"plus",subscriptionStatus:status,hasOpenSubscription:true};
    }
    if (!["canceled","incomplete_expired"].includes(status)) open ??= status;
  }
  return {plan:"free",subscriptionStatus:open ?? latest ?? "none",hasOpenSubscription:Boolean(open)};
}
