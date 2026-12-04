"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  createUserWithEmailAndPassword, reload, sendEmailVerification, signInWithEmailAndPassword, type User,
} from "firebase/auth";
import { ArrowRight, FolderOpen, GitBranch, ListChecks, Mail, MessagesSquare } from "lucide-react";
import { AccountFrame } from "@/components/account/AccountFrame";
import {
  accountAuth, accountSignOut, firebaseReady, friendlyAccountError, githubSignIn, googleSignIn,
  resetAccountPassword, startSession, useTayoAccount,
} from "@/lib/account/client";
import { useAuth } from "@/lib/auth-context";
import { legacyApiAvailable } from "@/lib/api";
import styles from "./account.module.css";

type Mode = "signin" | "create" | "reset";
const newPasswordMinimum = 15;

function mayOpenWorkspace(account: User) {
  return account.emailVerified || account.providerData.some(provider => provider.providerId === "google.com");
}

export default function LoginView({ next, gated, configured }: { next: string; gated: boolean; configured: boolean }) {
  const router = useRouter();
  const { user, loading } = useTayoAccount();
  const legacy = useAuth();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [opening, setOpening] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const available = firebaseReady && (!gated || configured);
  const disabled = loading || busy || opening || !available;
  const attempted = useRef<string | null>(null);
  const inFlight = useRef(false);

  const openStudio = useCallback(async (account: User, refresh = false) => {
    if (inFlight.current) return;
    attempted.current = account.uid;
    inFlight.current = true;
    setError("");
    setOpening(true);
    try {
      if (gated) await startSession(account, refresh);
      window.location.replace(next);
    } catch (cause) {
      setError(friendlyAccountError(cause));
      setOpening(false);
      inFlight.current = false;
    }
  }, [gated, next]);

  useEffect(() => {
    if (available && user && mayOpenWorkspace(user) && attempted.current !== user.uid) {
      void openStudio(user);
    }
  }, [available, openStudio, user]);

  async function action(work: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    setError("");
    try { await work(); }
    catch (cause) { setError(friendlyAccountError(cause)); }
    finally { setBusy(false); }
  }

  async function social(signIn: typeof googleSignIn) {
    const { user: account } = await signIn();
    if (mayOpenWorkspace(account)) await openStudio(account);
  }

  function emailAction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void action(async () => {
      const address = String(data.get("email") ?? "").trim();
      if (mode === "reset") {
        await resetAccountPassword(address);
        setMessage("If an account can reset its password, you’ll receive an email with a link.");
        return;
      }
      const password = String(data.get("password") ?? "");
      if (mode === "create") {
        if ([...password].length < newPasswordMinimum) throw new Error("Use at least 15 characters for your password.");
        const { user: account } = await createUserWithEmailAndPassword(accountAuth(), address, password);
        await sendEmailVerification(account);
        setMessage("Verification email sent.");
        return;
      }
      const { user: account } = await signInWithEmailAndPassword(accountAuth(), address, password);
      if (mayOpenWorkspace(account)) await openStudio(account);
    });
  }

  function researchLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void action(async () => {
      await legacy.login(String(data.get("email")), String(data.get("password")));
      router.push("/dashboard");
    });
  }

  function changeMode(value: Mode) {
    setMode(value);
    setMessage("");
    setError("");
  }

  const waitingForEmail = user && !mayOpenWorkspace(user);
  const title = user
    ? waitingForEmail ? "Verify your email" : "Your account"
    : mode === "create" ? "Create your account" : mode === "reset" ? "Reset your password" : "Sign in to Tayo";

  return <AccountFrame showStudioLink={false}><main className={styles.login}>
    <aside className={styles.loginOverview} aria-label="About Career Studio">
      <div className={styles.loginArtwork} aria-hidden><span /><span /><span /></div>
      <div className={styles.introCopy}>
        <p className={styles.loginEyebrow}>Career Studio</p>
        <p className={styles.loginHeadline}>Make your next <em>career move.</em></p>
        <p className={styles.loginIntro}>Find openings that fit your résumé and prepare for what comes next.</p>
      </div>
      <ul className={styles.loginFeatures}>
        <li><FolderOpen size={18} aria-hidden /> Résumé and career map</li>
        <li><ListChecks size={18} aria-hidden /> Saved roles and applications</li>
        <li><MessagesSquare size={18} aria-hidden /> Interview preparation</li>
      </ul>
    </aside>
    <section className={styles.loginCard} aria-labelledby="tayo-login-title" aria-busy={loading || opening}>
      <h1 id="tayo-login-title">{title}</h1>
      {user ? <>
        <p className={styles.signedInAddress}>{user.email || user.displayName}</p>
        <div className={styles.stack}>
          {opening ? <button type="button" className={styles.primary} disabled>Opening workspace…</button>
          : waitingForEmail ? user.email ? <>
            <p>Open the verification link in your inbox to continue. You can send a new link below.</p>
            <button type="button" className={styles.primary} disabled={disabled} onClick={() => action(async () => {
              await reload(user);
              if (!user.emailVerified) throw new Error("Your email is still unverified. Open the link in your inbox and try again.");
              await openStudio(user, true);
            })}>I’ve verified my email <ArrowRight size={16} aria-hidden /></button>
            <button type="button" className={styles.secondary} disabled={disabled} onClick={() => action(async () => {
              await sendEmailVerification(user);
              setMessage("Verification email sent.");
            })}>Send verification email</button>
          </> : <p>This account has no email address. Use an account with a verified email address to continue.</p>
          : <button type="button" className={styles.primary} disabled={disabled} onClick={() => void openStudio(user)}>
            Continue to workspace <ArrowRight size={16} aria-hidden />
          </button>}
          <button type="button" className={styles.secondary} disabled={busy || opening} onClick={() => action(async () => {
            await accountSignOut();
            attempted.current = null;
            setEmail("");
            changeMode("signin");
          })}>Sign out</button>
        </div>
      </> : <>
        <p>{mode === "reset" ? "Enter the email address you use for Studio." :
          mode === "create" ? "Use an email address you can verify." : "Choose how you want to open your workspace."}</p>
        {mode === "signin" && <>
          <div className={styles.providerGrid}>
            <button type="button" aria-label="Continue with Google" className={styles.provider} disabled={disabled} onClick={() => action(() => social(googleSignIn))}>
              <span className={styles.googleG} aria-hidden>G</span> Google
            </button>
            <button type="button" aria-label="Continue with GitHub" className={styles.provider} disabled={disabled} onClick={() => action(() => social(githubSignIn))}>
              <GitBranch size={19} aria-hidden /> GitHub
            </button>
          </div>
          <div className={styles.loginDivider}>or use email</div>
        </>}
        <form className={styles.stack} method="post" onSubmit={emailAction}>
          <label>Email address<input type="email" name="email" value={email} autoComplete="username" placeholder="you@example.com"
            disabled={disabled} required onChange={event => setEmail(event.target.value)} /></label>
          {mode !== "reset" && <div className={styles.passwordField}>
            <label>Password<input key={mode} type="password" name="password" placeholder="Enter your password"
              autoComplete={mode === "create" ? "new-password" : "current-password"}
              minLength={mode === "create" ? newPasswordMinimum : undefined}
              aria-describedby={mode === "create" ? "new-password-hint" : undefined}
              disabled={disabled} required /></label>
            {mode === "create" && <small id="new-password-hint">Use 15 characters or more.</small>}
          </div>}
          {mode === "signin" && <button type="button" className={styles.forgot} disabled={disabled} onClick={() => changeMode("reset")}>Forgot password?</button>}
          <button type="submit" className={styles.primary} disabled={disabled}>
            {busy ? "Please wait…" : mode === "reset" ? "Send reset link" : mode === "create" ? "Create account" : "Sign in with email"}
            {mode === "reset" ? <Mail size={16} aria-hidden /> : <ArrowRight size={16} aria-hidden />}
          </button>
        </form>
        <div className={styles.modeSwitch}>{mode === "signin"
          ? <>New to Tayo? <button type="button" disabled={disabled} onClick={() => changeMode("create")}>Create an account</button></>
          : <button type="button" disabled={disabled} onClick={() => changeMode("signin")}>Back to sign in</button>}</div>
        {!gated && <Link className={styles.deviceLink} href="/studio">Continue on this device</Link>}
      </>}
      {!available && <p className={styles.notice} role="status">
        {gated ? "Studio sign-in is temporarily unavailable. Try again later." : "Studio sign-in is awaiting setup for this deployment."}
      </p>}
      <div role="status" className={styles.status}>{message}</div>
      <div role="alert" className={styles.loginError}>{error}</div>
      {(legacy.isAuthenticated || legacyApiAvailable) && <details className={styles.legacy}>
        <summary>Research workspace sign-in</summary>
        {legacy.isAuthenticated ? <Link className={styles.secondary} href="/dashboard">Open research dashboard</Link> :
          <form method="post" onSubmit={researchLogin} className={styles.stack}>
            <label>Research account email<input type="email" name="email" autoComplete="username" required /></label>
            <label>Research account password<input type="password" name="password" autoComplete="current-password" required /></label>
            <button disabled={busy} type="submit" className={styles.secondary}>Sign in to Research</button>
            <Link href="/signup">Create a research account</Link>
          </form>}
      </details>}
    </section>
  </main></AccountFrame>;
}
