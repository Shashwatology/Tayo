import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Compass } from "lucide-react";
import { AccountFrame } from "@/components/account/AccountFrame";
import styles from "@/components/account/account.module.css";

export const metadata: Metadata = { title: "Page not found | Tayo" };

// Shown for any address the site does not have, with a 404 status. It is sent along with every page,
// so it stays a Server Component with nothing of its own to load.
export default function NotFound() {
  return (
    <AccountFrame>
      <main className={styles.login}>
        <section className={styles.intro}>
          <div className={styles.kicker}>
            <span />
            Page not found
          </div>
          <h1>
            This page is{" "}
            <br />
            not <em>here.</em>
          </h1>
          <p>
            The address may be mistyped, or the page may have moved. Nothing
            in your studio is affected.
          </p>
        </section>
        <section className={styles.loginCard}>
          <Compass size={25} strokeWidth={1.5} />
          <h2>Where to next</h2>
          <p>These are the places people usually mean.</p>
          <div style={{ display: "grid", gap: 10 }}>
            <Link className={styles.primary} href="/studio">
              Open Career Studio <ArrowRight size={16} />
            </Link>
            <Link className={styles.secondary} href="/">
              Back to the homepage
            </Link>
            <Link className={styles.secondary} href="/shield">
              InterviewShield
            </Link>
          </div>
        </section>
      </main>
    </AccountFrame>
  );
}
