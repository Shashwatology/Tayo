"use client";

import { getApps, initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { useEffect, useState } from "react";

const options = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const firebaseReady = Object.values(options).every(Boolean);

function app() {
  if (!firebaseReady) throw new Error("Google sign-in is awaiting configuration. You can continue in the local studio.");
  return getApps().find(item => item.name === "tayo-web") ?? initializeApp(options, "tayo-web");
}

export const accountAuth = () => getAuth(app());
export const accountStore = () => getFirestore(app());

export async function googleSignIn() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  return signInWithPopup(accountAuth(), provider);
}

export function useTayoAccount() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(firebaseReady);
  useEffect(() => {
    if (!firebaseReady) return;
    return onAuthStateChanged(accountAuth(), current => {
      setUser(current);
      setLoading(false);
    }, () => {
      setUser(null);
      setLoading(false);
    });
  }, []);
  return { user, loading };
}

export async function accountHeaders(): Promise<{ Authorization: string }> {
  const current = accountAuth().currentUser;
  if (!current) throw new Error("Sign in to continue.");
  return { Authorization: `Bearer ${await current.getIdToken()}` };
}

async function session(method: "POST" | "DELETE", headers?: HeadersInit) {
  const response = await fetch("/api/auth/session", {
    method, headers, cache: "no-store", signal: AbortSignal.timeout(20_000),
  }).catch(() => null);
  if (response?.ok) return;
  if (!response) throw new Error("The connection was interrupted. Try again.");
  const body: { error?: unknown } | null = await response.json().catch(() => null);
  throw new Error(typeof body?.error === "string" ? body.error : "The service is temporarily unavailable.");
}

/** Exchanges the Google sign-in that just completed for the server session the Studio requires. */
export const startSession = async (user: User) => session("POST", { Authorization: `Bearer ${await user.getIdToken()}` });
export const endSession = () => session("DELETE");

export async function accountSignOut() {
  await endSession();
  await signOut(accountAuth());
}

export function friendlyAccountError(error: unknown) {
  const code = typeof error === "object" && error && "code" in error ? String(error.code) : "";
  if (code.includes("popup-closed") || code.includes("cancelled-popup")) return "The Google window was closed.";
  if (code.includes("popup-blocked")) return "Allow pop-ups for this site and try again.";
  if (code.includes("unauthorized-domain")) return "This domain is awaiting Google sign-in activation.";
  if (code.includes("permission-denied")) return "Your account does not have access to this item.";
  if (code.includes("network")) return "The connection was interrupted. Try again.";
  if (code) return "The service could not complete this action. Check your account and try again.";
  return error instanceof Error ? error.message : "The action could not be completed.";
}
