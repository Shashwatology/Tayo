"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowRight, LockKeyhole } from "lucide-react";
import { signOut } from "firebase/auth";
import { AccountFrame } from "@/components/account/AccountFrame";
import { accountAuth, firebaseReady, friendlyAccountError, googleSignIn, useTayoAccount } from "@/lib/account/client";
import { useAuth } from "@/lib/auth-context";
import { legacyApiAvailable } from "@/lib/api";
import styles from "@/components/account/account.module.css";

function nextPage() {
  const page = new URLSearchParams(window.location.search).get("next");
  return page && ["/studio","/plans","/shield"].includes(page) ? page : "/studio";
}

export default function LoginPage() {
  const router = useRouter();
  const { user, loading } = useTayoAccount();
  const legacy = useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function action(work: () => Promise<void>) {
    setBusy(true); setMessage("");
    try { await work(); } catch (error) { setMessage(friendlyAccountError(error)); }
    finally { setBusy(false); }
  }
  function researchLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    action(async () => {
      await legacy.login(String(data.get("email")),String(data.get("password"))); router.push("/dashboard");
    });
  }
  return <AccountFrame><main className={styles.login}>
    <section className={styles.intro}><div className={styles.kicker}><span />Candidate account</div>
      <h1>Your work,<br />in one <em>place.</em></h1>
      <p>Bring your profile, applications and interview preparation with you across devices.</p>
      <div className={styles.sheet}><div className={styles.sheetHeader}>Your workspace <span>↗</span></div>
        <div><b>Profile</b><span>Skills &amp; experience</span></div>
        <div><b>Applications</b><span>Outreach &amp; follow-ups</span></div>
        <div><b>Interviews</b><span>Practice &amp; preparation</span></div>
      </div>
    </section>
    <section className={styles.loginCard}><LockKeyhole size={25} strokeWidth={1.5}/>
      <h2>{user ? "Your account" : "Welcome to Tayo."}</h2>
      <p>{user ? (user.email || user.displayName) : "Sign in to save a private copy of your studio."}</p>
      {loading ? <p role="status">Checking account…</p> : user ? <div className={styles.stack}>
        <button className={styles.primary} onClick={() => router.push(nextPage())}>Continue <ArrowRight size={16} /></button>
        <button disabled={busy} className={styles.secondary} onClick={() => action(async () => { await signOut(accountAuth()); setMessage("Signed out."); })}>Sign out</button>
      </div> : <div className={styles.stack}>
        <button className={styles.primary} disabled={busy || !firebaseReady} onClick={() => action(async () => { await googleSignIn(); router.push(nextPage()); })}>
          <span className={styles.googleG} aria-hidden>G</span> Continue with Google <ArrowRight size={16}/></button>
        {!firebaseReady && <small>Google sign-in is awaiting activation for this deployment.</small>}
        <Link className={styles.secondary} href="/studio">Continue on this device</Link>
      </div>}
      <details className={styles.legacy}><summary>Research workspace sign-in</summary>
        {legacy.isAuthenticated ? <Link className={styles.secondary} href="/dashboard">Open research dashboard</Link> : legacyApiAvailable ?
          <form onSubmit={researchLogin} className={styles.stack}><label>Email<input type="email" name="email" autoComplete="username" required /></label>
            <label>Password<input type="password" name="password" autoComplete="current-password" required /></label>
            <button disabled={busy} className={styles.secondary}>Sign in with email</button><Link href="/signup">Create a research account</Link></form> :
          <p>The research API is awaiting activation for this deployment.</p>}
      </details><div role="status" className={styles.status}>{message}</div>
    </section>
  </main></AccountFrame>;
}
