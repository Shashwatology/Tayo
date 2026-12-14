type Item = { id: string; current_period_end?: number; price: { id: string; product: string | { id: string } } };
type Subscription = { id: string; status: string; current_period_end?: number; items: { data: Item[]; has_more: boolean } };
type Plan = { product: string; prices: ReadonlySet<string> };

export async function summarizeSubscriptions(
  history: AsyncIterable<Subscription>, plan: Plan, remainingItems: (id: string, cursor: string) => AsyncIterable<Item>,
  now = Date.now(),
) {
  const matches = ({price}: Item) => plan.prices.has(price.id) ||
    (typeof price.product === "string" ? price.product : price.product.id) === plan.product;
  let latest: string | undefined;
  let open: string | undefined;
  let active: { plan: string; subscriptionStatus: string; hasOpenSubscription: boolean; accessUntil: number } | undefined;
  for await (const subscription of history) {
    const items = subscription.items;
    const relevant = items.data.filter(matches);
    if (items.has_more) {
      const last = items.data.at(-1);
      for await (const item of remainingItems(subscription.id, last?.id || "")) {
        if (matches(item)) relevant.push(item);
      }
    }
    if (!relevant.length) continue;
    const status = subscription.status;
    latest ??= status;
    if (status === "active" || status === "trialing") {
      const accessUntil = relevant.reduce((latestEnd, item) => {
        const seconds = item.current_period_end ?? subscription.current_period_end ?? 0;
        const end = seconds * 1000;
        return Number.isSafeInteger(end) ? Math.max(latestEnd, end) : latestEnd;
      }, 0);
      if (accessUntil > now && accessUntil > (active?.accessUntil ?? 0))
        active = { plan: "plus", subscriptionStatus: status, hasOpenSubscription: true, accessUntil };
    }
    if (!["canceled","incomplete_expired"].includes(status)) open ??= status;
  }
  return active ?? {plan:"free",subscriptionStatus:open ?? latest ?? "none",hasOpenSubscription:Boolean(open)};
}
