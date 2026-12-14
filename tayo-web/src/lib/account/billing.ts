import "server-only";
import Stripe from "stripe";
import { randomUUID } from "node:crypto";
import { AccountError, adminStore } from "./server";
import { reconcileSubscription } from "./reconcile";
import { summarizeSubscriptions } from "./plan-state";
import { signInConfigured } from "./gate";

let client: Stripe | undefined;
export function stripeClient() {
  if (!process.env.STRIPE_SECRET_KEY) throw new AccountError(503, "Subscriptions are awaiting billing activation.");
  return client ??= new Stripe(process.env.STRIPE_SECRET_KEY, { maxNetworkRetries: 1, timeout: 8000 });
}
export function priceId() {
  if (!process.env.STRIPE_PLUS_PRICE_ID) throw new AccountError(503, "The subscription price is awaiting activation.");
  return process.env.STRIPE_PLUS_PRICE_ID;
}

export async function monthlyPrice() {
  if (!signInConfigured() || !process.env.STRIPE_WEBHOOK_SECRET?.trim())
    throw new AccountError(503, "Subscriptions are awaiting billing activation.");
  appOrigin();
  const price = await stripeClient().prices.retrieve(priceId());
  if (!price.active || price.currency !== "inr" || !price.unit_amount || price.recurring?.interval !== "month" ||
      price.recurring.interval_count !== 1 || price.recurring.usage_type !== "licensed" || price.billing_scheme !== "per_unit") {
    throw new AccountError(503, "The monthly price is awaiting activation.");
  }
  return price;
}

export function appOrigin() {
  const raw = process.env.TAYO_APP_ORIGIN ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL : undefined);
  if (!raw) throw new AccountError(503, "Billing return links are awaiting activation.");
  const url = new URL(raw);
  if (url.protocol !== "https:" && !(process.env.NODE_ENV === "development" && url.hostname === "localhost")) {
    throw new AccountError(503, "Billing requires a secure return address.");
  }
  return url.origin;
}

async function customerFor(uid: string, email?: string) {
  const db = await adminStore();
  const ref = db.collection("billingAccounts").doc(uid);
  const key = randomUUID();
  const state = await db.runTransaction(async tx => {
    const previous = (await tx.get(ref)).data();
    if (previous) return previous;
    tx.create(ref, {customerKey: key});
    return {customerKey: key, customerId: null};
  });
  if (typeof state.customerId === "string") return state.customerId;
  const customer = await stripeClient().customers.create({ metadata: { tayoUid: uid }, email }, {
    idempotencyKey: "tayo-customer-" + state.customerKey,
  });
  return db.runTransaction(async tx => {
    const current = (await tx.get(ref)).data()?.customerId;
    if (typeof current === "string") return current;
    tx.set(ref, { customerId: customer.id }, { merge: true });
    tx.create(db.collection("billingCustomers").doc(customer.id), { uid });
    return customer.id;
  });
}

export async function currentSubscription(customer: string, checkoutProduct?: string) {
  const stripe = stripeClient();
  const currentPrice = priceId();
  const product = checkoutProduct ?? (await stripe.prices.retrieve(currentPrice)).product;
  const prices = new Set([currentPrice, ...(process.env.STRIPE_PLUS_LEGACY_PRICE_IDS || "").split(",").map(id => id.trim()).filter(Boolean)]);
  return summarizeSubscriptions(stripe.subscriptions.list({customer,status:"all",limit:100}),
    { product: typeof product === "string" ? product : product.id, prices },
    (subscription, cursor) => stripe.subscriptionItems.list({subscription,limit:100,starting_after:cursor || undefined}));
}

export async function checkout(uid: string, email?: string) {
  const db = await adminStore();
  const price = await monthlyPrice();
  const origin = appOrigin();
  const customer = await customerFor(uid, email);
  const {hasOpenSubscription} = await currentSubscription(customer, typeof price.product === "string" ? price.product : price.product.id);
  if (hasOpenSubscription) return portal(uid);
  const ref = db.collection("billingAccounts").doc(uid);
  const now = Date.now();
  const intent = await db.runTransaction(async tx => {
    const saved = (await tx.get(ref)).data();
    if (saved?.checkoutPrice === price.id && saved?.checkoutExpires > now) {
      return {key: String(saved.checkoutKey), expires: Number(saved.checkoutExpires)};
    }
    const next = {key: randomUUID(), expires: Math.floor((now + 3600000) / 1000) * 1000};
    tx.set(ref, {checkoutKey: next.key, checkoutExpires: next.expires, checkoutPrice: price.id}, {merge:true});
    return next;
  });
  const session = await stripeClient().checkout.sessions.create({
    mode: "subscription", customer, line_items: [{price: price.id, quantity: 1}],
    client_reference_id: uid, subscription_data: {metadata: {tayoUid: uid}},
    expires_at: Math.floor(intent.expires / 1000), success_url: origin + "/plans?checkout=complete", cancel_url: origin + "/plans?checkout=cancelled",
  }, {idempotencyKey: "tayo-checkout-" + intent.key});
  if (!session.url) throw new AccountError(503, "Checkout is awaiting activation.");
  return session.url;
}

export async function portal(uid: string) {
  const db = await adminStore();
  const customer = (await db.collection("billingAccounts").doc(uid).get()).data()?.customerId;
  if (typeof customer !== "string") throw new AccountError(409, "This account has no billing customer yet.");
  const session = await stripeClient().billingPortal.sessions.create({customer, return_url: appOrigin() + "/plans"});
  return session.url;
}

export async function applyEvent(event: Stripe.Event) {
  if (!event.type.startsWith("customer.subscription.")) return;
  const subscription = event.data.object as Stripe.Subscription;
  const customer = typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id;
  await reconcileSubscription(await adminStore(), event.id, customer, currentSubscription);
}
