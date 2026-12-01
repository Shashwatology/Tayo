"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowRight, LockKeyhole } from "lucide-react";
import { AccountFrame } from "@/components/account/AccountFrame";
import { accountSignOut, firebaseReady, friendlyAccountError, googleSignIn, startSession, useTayoAccount } from "@/lib/account/client";
import { useAuth } from "@/lib/auth-context";
import { legacyApiAvailable } from "@/lib/api";
import styles from "@/components/account/account.module.css";

/** `gated` is the server's answer to whether this deployment requires sign-in; `next` is already sanitised. `mail` says a welcome note follows a first sign-in. */
export default function LoginView({ next, gated, mail }: { next: string; gated: boolean; mail: boolean }) {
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
  async function enter() {
    await googleSignIn();
    if (!gated) { router.push(next); return; }
    await startSession();
    // A full load, so the destination is rendered against the new session cookie.
    window.location.assign(next);
  }
  function researchLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    action(async () => {
      await legacy.login(String(data.get("email")),String(data.get("password"))); router.push("/dashboard");
    });
  }
  const googleButton = <button className={styles.primary} disabled={busy || !firebaseReady} onClick={() => action(enter)}>
    <span className={styles.googleG} aria-hidden>G</span> Continue with Google <ArrowRight size={16}/></button>;
  return <AccountFrame><main className={styles.login}>
    <section className={styles.intro}><div className={styles.kicker}><span />Candidate account</div>
      <h1>Your work,{" "}<br />in one <em>place.</em></h1>
      <p>Bring your profile, applications and interview preparation with you across devices.</p>
      <div className={styles.sheet}><div className={styles.sheetHeader}>Your workspace <span>↗</span></div>
        <div><b>Profile</b><span>Skills &amp; experience</span></div>
        <div><b>Applications</b><span>Outreach &amp; follow-ups</span></div>
        <div><b>Interviews</b><span>Practice &amp; preparation</span></div>
      </div>
    </section>
    <section className={styles.loginCard}><LockKeyhole size={25} strokeWidth={1.5}/>
      <h2>{user ? "Your account" : "Welcome to Tayo."}</h2>
      <p>{user ? (user.email || user.displayName) : gated ? "Sign in with Google to open your studio." : "Sign in to save a private copy of your studio."}</p>
      {loading ? <p role="status">Checking account…</p> : user ? <div className={styles.stack}>
        {gated ? <>{googleButton}{!busy && <small>Confirm your Google account to continue.</small>}</> :
          <button className={styles.primary} onClick={() => router.push(next)}>Continue <ArrowRight size={16} /></button>}
        <button disabled={busy} className={styles.secondary} onClick={() => action(async () => { await accountSignOut(); setMessage("Signed out."); })}>Sign out</button>
      </div> : <div className={styles.stack}>
        {googleButton}
        {firebaseReady && mail && <small>After your first sign-in, Tayo emails a welcome note to your Google address.</small>}
        {!firebaseReady && <small>{gated ? "This build does not include the Firebase web configuration, so Google sign-in cannot start. Rebuild the app with the NEXT_PUBLIC_FIREBASE_* variables set." : "Google sign-in is awaiting activation for this deployment."}</small>}
        {!gated && <Link className={styles.secondary} href="/studio">Continue on this device</Link>}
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
