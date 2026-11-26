"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { doc, getDocFromServer, serverTimestamp, setDoc, writeBatch } from "firebase/firestore";
import { accountStore, firebaseReady, friendlyAccountError, googleSignIn, useTayoAccount } from "@/lib/account/client";
import { discardGuestTransfer, offerGuestTransfer, onGuestTransfer, readGuestTransfer } from "@/lib/account/guest-handoff";
import styles from "./account.module.css";

type Props = { value: unknown; onRestore: (data: unknown) => void; onClearLocal?: () => void };
const slots = ["one", "two", "three"];

export function CloudWorkspace(props: Props) {
  const {user, loading} = useTayoAccount();
  return <details className={styles.panel}><summary>Cloud workspace</summary>
    {user ? <CloudControls key={user.uid} uid={user.uid} {...props} /> :
      loading ? <p>Checking your account…</p> : <GuestSignIn value={props.value}/>}
  </details>;
}

function GuestSignIn({value}: {value:unknown}) {
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  async function connect() {
    setBusy(true); setMessage("");
    try {
      const result = await googleSignIn();
      offerGuestTransfer(result.user.uid, value);
    } catch (error) { setMessage(friendlyAccountError(error)); }
    finally { setBusy(false); }
  }
  return <div className={styles.stack}><p>Carry your current device workspace through sign-in. You can review it before importing it into the account.</p>
    <button disabled={!firebaseReady || busy} type="button" onClick={connect}>Sign in and carry this workspace</button>
    {!firebaseReady && <p>Google sign-in is awaiting activation. Continue using this device.</p>}
    <p role="status">{message}</p></div>;
}

export function GuestImportNotice({uid,onImport}: {uid:string;onImport:(value:unknown)=>void}) {
  const pending = useSyncExternalStore(onGuestTransfer,() => readGuestTransfer(uid),() => null);
  const [message,setMessage] = useState("");
  if (!pending) return null;
  return <section className={styles.panel} aria-label="Import guest workspace"><strong>Bring your guest workspace into this account?</strong>
    <p>Import replaces the workspace currently open on this device. Your saved cloud copies are only changed when you choose Save copy. This invitation expires in two minutes.</p>
    <div className={styles.actions}><button type="button" onClick={() => {
      const current=readGuestTransfer(uid);
      if (!current) return;
      try { onImport(current.value); discardGuestTransfer(); } catch (error) { setMessage(friendlyAccountError(error)); }
    }}>Import guest workspace</button><button type="button" onClick={discardGuestTransfer}>Keep account workspace</button></div>
    <p role="status">{message}</p></section>;
}

function CloudControls({uid, value, onRestore, onClearLocal}: Props & {uid: string}) {
  const [slot, setSlot] = useState("current");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmErase, setConfirmErase] = useState(false);
  function ref(key: string) {
    return doc(accountStore(), "users", uid, key === "current" ? "workspace" : "versions", key);
  }
  async function action(operation: "save" | "restore" | "erase") {
    if (busy) return;
    setBusy(true); setMessage("");
    try {
      if (operation === "erase") {
        const batch = writeBatch(accountStore());
        ["current", ...slots].forEach(key => batch.delete(ref(key)));
        await batch.commit();
        onClearLocal?.(); setConfirmErase(false);
        setMessage("Cloud copies erased.");
      } else if (operation === "restore") {
        const result = await getDocFromServer(ref(slot));
        if (!result.exists()) throw new Error("This slot has no saved workspace.");
        onRestore(JSON.parse(result.data().data)); setMessage("Saved workspace restored.");
      } else {
        const data = JSON.stringify(value);
        if (new TextEncoder().encode(data).length > 380000) throw new Error("Your workspace exceeds the 380 KB cloud snapshot limit.");
        await setDoc(ref(slot), {data, updatedAt: serverTimestamp()});
        setMessage("Workspace saved to this account.");
      }
    } catch (error) { setMessage(friendlyAccountError(error)); }
    finally { setBusy(false); }
  }
  return <div className={styles.stack}>
    <p>Save your profile, resume text and applications to your private account. Restoring replaces your current device workspace.</p>
    <label>Save location<select value={slot} disabled={busy} onChange={e => setSlot(e.target.value)}>
      <option value="current">Current workspace · Free</option>
      {slots.map((id, i) => <option value={id} key={id}>Checkpoint {i+1} · Plus</option>)}
    </select></label>
    <div className={styles.actions}><button type="button" disabled={busy} onClick={() => action("save")}>Save copy</button>
      <button type="button" disabled={busy} onClick={() => action("restore")}>Restore copy</button></div>
    <Link href="/plans">Compare plans</Link>
    {confirmErase ? <div className={styles.stack}><p>Permanently erase your cloud workspace and all three checkpoints{onClearLocal ? ", and clear this device workspace" : ""}?</p>
      <div className={styles.actions}><button type="button" disabled={busy} onClick={() => action("erase")}>Confirm erase</button>
      <button type="button" disabled={busy} onClick={() => setConfirmErase(false)}>Keep data</button></div></div>
      : <button type="button" disabled={busy} onClick={() => setConfirmErase(true)}>Erase workspace data</button>}
    <p role="status">{message}</p>
  </div>;
}
