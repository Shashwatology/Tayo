"use client";

import { getApps, initializeApp } from "firebase/app";
import {
  GithubAuthProvider, GoogleAuthProvider, getAuth, onAuthStateChanged, sendPasswordResetEmail,
  signInWithPopup, signOut, type User,
} from "firebase/auth";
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
  if (!firebaseReady) throw new Error("Studio sign-in is awaiting configuration.");
  return getApps().find(item => item.name === "tayo-web") ?? initializeApp(options, "tayo-web");
}

export const accountAuth = () => getAuth(app());
export const accountStore = () => getFirestore(app());

export async function googleSignIn() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  return signInWithPopup(accountAuth(), provider);
}

export function githubSignIn() {
  const provider = new GithubAuthProvider();
  provider.addScope("user:email");
  return signInWithPopup(accountAuth(), provider);
}

export async function resetAccountPassword(email: string) {
  try {
    await sendPasswordResetEmail(accountAuth(), email);
  } catch (error) {
    if (accountErrorCode(error) !== "auth/user-not-found") throw error;
  }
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

/** Exchanges a recent Firebase sign-in for the server session Studio requires. */
export const startSession = async (user: User, refresh = false) => session("POST", { Authorization: `Bearer ${await user.getIdToken(refresh)}` });
export const endSession = () => session("DELETE");

export async function accountSignOut() {
  await endSession();
  await signOut(accountAuth());
}

function accountErrorCode(error: unknown) {
  return typeof error === "object" && error && "code" in error ? String(error.code) : "";
}

export function friendlyAccountError(error: unknown) {
  const code = accountErrorCode(error);
  if (code.includes("popup-closed") || code.includes("cancelled-popup")) return "The sign-in window was closed.";
  if (code.includes("popup-blocked")) return "Allow pop-ups for this site and try again.";
  if (code.includes("unauthorized-domain")) return "This domain is awaiting sign-in activation.";
  if (code === "auth/account-exists-with-different-credential") return "Use the sign-in method you originally used for this account.";
  if (["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found", "auth/user-disabled"].includes(code)) {
    return "Sign-in failed. Check your details or try a different sign-in method.";
  }
  if (code === "auth/weak-password" || code === "auth/password-does-not-meet-requirements") {
    return "Choose a stronger password, then try again.";
  }
  if (code === "auth/too-many-requests") return "Too many attempts. Wait a few minutes and try again.";
  if (code.includes("permission-denied")) return "Your account does not have access to this item.";
  if (code.includes("network")) return "The connection was interrupted. Try again.";
  if (code) return "The service could not complete this action. Check your account and try again.";
  return error instanceof Error ? error.message : "The action could not be completed.";
}
