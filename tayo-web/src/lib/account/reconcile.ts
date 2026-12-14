import type { Firestore } from "firebase-admin/firestore";

export type SubscriptionState = { plan: string; subscriptionStatus: string; accessUntil?: number };

export async function reconcileSubscription(db: Firestore, eventId: string, customerId: string,
  readCurrent: (customer: string) => Promise<SubscriptionState>) {
  const mapping = await db.collection("billingCustomers").doc(customerId).get();
  if (!mapping.exists) return;
  const { FieldValue } = await import("firebase-admin/firestore");
  const uid = String(mapping.data()?.uid);
  const receipt = db.collection("billingEvents").doc(eventId);
  const entitlement = db.collection("entitlements").doc(uid);
  await db.runTransaction(async tx => {
    const [received] = await tx.getAll(receipt, entitlement);
    if (received.exists) return;
    // Concurrent deliveries contend on the entitlement. On a retry, ask Stripe for its latest state again.
    const state = await readCurrent(customerId);
    tx.set(entitlement, {plan: state.plan, subscriptionStatus: state.subscriptionStatus,
      accessUntil: state.accessUntil ?? 0, updatedAt: FieldValue.serverTimestamp()});
    tx.create(receipt, {processedAt: FieldValue.serverTimestamp(), expiresAt: new Date(Date.now() + 32 * 86400000)});
  });
}
