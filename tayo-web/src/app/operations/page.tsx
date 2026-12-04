import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { AccountFrame } from "@/components/account/AccountFrame";
import styles from "@/components/account/account.module.css";
import { studioRole } from "@/lib/account/access";
import { loginPath, signInConfigured } from "@/lib/account/gate";
import { sessionAccount } from "@/lib/account/session";
import { claudeConfigured } from "@/lib/ai/claude";
import { dailyLimit } from "@/lib/ai/quota";
import { mailSettings } from "@/lib/mail/settings";

export const metadata = { title: "Operator diagnostics | Tayo", robots: { index: false, follow: false } };

export default async function OperationsPage() {
  await connection();
  const account = await sessionAccount();
  if (!account) redirect(loginPath("/operations"));
  const role = studioRole(account.uid, process.env);
  if (role === "student") notFound();
  const env = process.env;
  const checks = [
    ["Firebase sign-in", signInConfigured()],
    ["Claude", claudeConfigured() && dailyLimit(env) > 0],
    ["Stripe billing", Boolean(env.STRIPE_SECRET_KEY && env.STRIPE_PLUS_PRICE_ID && env.STRIPE_WEBHOOK_SECRET)],
    ["SMTP sender", Boolean(mailSettings())],
    ["Cron credential", (env.CRON_SECRET?.trim().length ?? 0) >= 16],
    ["Legacy research API", Boolean(env.NEXT_PUBLIC_API_URL)],
  ] as const;
  return (
    <AccountFrame>
      <main className={styles.plans}>
        <h1>Operator diagnostics</h1>
        <p>Signed in as {role}. This page shows deployment settings.</p>
        <dl>
          {checks.map(([name, configured]) => (
            <div key={name}><dt>{name}</dt><dd>{configured ? "Configured" : "Setup required"}</dd></div>
          ))}
        </dl>
        <Link className={styles.secondary} href="/studio?tab=account">Return to Studio</Link>
      </main>
    </AccountFrame>
  );
}
