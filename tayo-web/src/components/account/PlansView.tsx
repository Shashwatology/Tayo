"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { Check, ArrowUpRight } from "lucide-react";
import { AccountFrame } from "@/components/account/AccountFrame";
import { StudioLink } from "@/components/account/StudioLink";
import { hasActivePlus } from "@/lib/account/access";
import { accountHeaders, accountStore, firebaseReady, friendlyAccountError, useTayoAccount } from "@/lib/account/client";
import styles from "@/components/account/account.module.css";

function Features({items}: {items: string[]}) {
  return <ul>{items.map(item => <li key={item}><Check aria-hidden size={15}/>{item}</li>)}</ul>;
}

/** What the price route answered: nothing yet, not on sale yet, no answer, or the monthly price in rupees. */
type Offer = "checking" | "soon" | "failed" | number;

export default function PlansView({ checkoutResult, claudeOn }: { checkoutResult?: string; claudeOn: boolean }) {
  const {user, loading} = useTayoAccount();
  const [offer, setOffer] = useState<Offer>("checking");
  const [record, setRecord] = useState<{uid:string; plan:string; subscriptionStatus:string; accessUntil:unknown} | null>(null);
  const [message, setMessage] = useState(checkoutResult === "complete" ?
    "Checkout returned. Your plan updates after the payment provider confirms the subscription." :
    checkoutResult === "cancelled" ? "Checkout closed." : "");
  const [busy, setBusy] = useState(false);
  const plus = Boolean(user && record?.uid === user.uid && hasActivePlus(record));
  const hasBilling = Boolean(user && record?.uid === user.uid && record.subscriptionStatus !== "none");
  const openBilling = hasBilling && record && !["canceled","incomplete_expired"].includes(record.subscriptionStatus);
  const price = typeof offer === "number" ? offer : null;
  // Plus can be bought only where the price is live and this deployment can sign people in.
  const onSale = price !== null && firebaseReady;
  useEffect(() => {
    const signal = new AbortController();
    fetch("/api/billing/price", {signal: signal.signal}).then(async res => {
      if (!res.ok) return setOffer("failed");
      // Where billing is not set up the route answers 200 with `configured: false`.
      const body: {configured?: boolean; unitAmount?: number} = await res.json();
      setOffer(body.configured && typeof body.unitAmount === "number" ? body.unitAmount / 100 : "soon");
    }).catch(() => { if (!signal.signal.aborted) setOffer("failed"); });
    return () => signal.abort();
  }, []);
  useEffect(() => {
    if (!user) return;
    return onSnapshot(doc(accountStore(),"entitlements",user.uid), snap => {
      const data = snap.data();
      setRecord({uid:user.uid, plan:data?.plan || "free", subscriptionStatus:data?.subscriptionStatus || "none", accessUntil:data?.accessUntil});
    }, () => { setMessage("Your subscription could not be refreshed."); });
  }, [user]);
  async function billing(which: "portal" | "checkout") {
    setBusy(true); setMessage("");
    try {
      const res = await fetch("/api/billing/" + which, {method:"POST", headers:await accountHeaders()});
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Billing is temporarily unavailable.");
      location.assign(body.url);
    } catch (error) { setMessage(friendlyAccountError(error)); setBusy(false); }
  }
  return <AccountFrame><main className={styles.plans}>
    <div className={styles.kicker}><span/>Membership</div><h1>A plan for <em>your next move.</em></h1>
    <p className={styles.subhead}>Start with a personal workspace. Keep a version for each career direction as your search grows.</p>
    <div className={styles.grid}>
      <section className={styles.plan}><h2>Studio</h2><div className={styles.price}>Free</div>
        <p>For a focused, individual search.</p><Features items={["Resume & role map","Application tracker and interview guide","One private cloud save with an account"]}/>
        <StudioLink className={styles.secondary}><ArrowUpRight size={16}/></StudioLink></section>
      <section className={styles.featured}><h2>Studio Plus</h2><div className={styles.price}>{price === null ? "Monthly" : <>{new Intl.NumberFormat("en-IN", {style:"currency",currency:"INR",maximumFractionDigits:2}).format(price)}<small> / month</small></>}</div>
        <p>{onSale ? "Monthly subscription. Manage or cancel in your billing portal." :
          offer === "checking" ? "Monthly subscription." :
          offer === "failed" ? "The price could not be loaded. Reload the page to try again." :
          "Subscriptions are not open yet."}</p>
        <Features items={["Everything in Studio", "Three additional cloud checkpoints",
          claudeOn ? "Claude-assisted résumé, outreach and interview prep" : "Claude writing is currently unavailable"]}/>
        {plus || openBilling ? <button disabled={busy} className={styles.primary} onClick={() => billing("portal")}>Manage subscription <ArrowUpRight size={16}/></button> :
        // Until Plus is on sale the paid card offers nothing to press: it must not lead to the free product.
        !onSale ? <button className={styles.primary} disabled>{offer === "checking" ? "Checking…" : offer === "failed" ? "Not available right now" : "Coming soon"}</button> :
        user ? <button className={styles.primary} disabled={busy || loading} onClick={() => billing("checkout")}>Subscribe monthly <ArrowUpRight size={16}/></button> :
        <Link className={styles.primary} href="/login?next=/plans">Sign in to subscribe <ArrowUpRight size={16}/></Link>}
        {hasBilling && !openBilling && <button className={styles.secondary} disabled={busy} onClick={() => billing("portal")}>Past invoices</button>}</section>
      <section className={styles.plan}><h2>Hiring teams</h2><div className={styles.price}>Pilot</div><p>For teams evaluating interview integrity.</p>
        <Features items={["InterviewShield workspace","Consent-led interview reviews","Pilot scope and pricing by agreement"]}/>
        <Link className={styles.secondary} href="/shield">Explore InterviewShield <ArrowUpRight size={16}/></Link></section>
    </div><p className={styles.status} role="status">{plus ? "Studio Plus is active. " : ""}{message}</p>
  </main></AccountFrame>;
}
