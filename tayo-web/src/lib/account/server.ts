import "server-only";
import type { DecodedIdToken } from "firebase-admin/auth";
import { adminCredentials, signInConfigured, studioRequiresAccount, studioSignInAllowed } from "./gate";

export class AccountError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

async function adminApp() {
  const { applicationDefault, cert, getApps, initializeApp } = await import("firebase-admin/app");
  const current = getApps().find(app => app.name === "tayo-admin");
  if (current) return current;
  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!projectId) throw new AccountError(503, "Cloud accounts are awaiting activation.");
  const email = process.env.FIREBASE_CLIENT_EMAIL;
  const key = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!adminCredentials(process.env)) throw new AccountError(503, "Cloud accounts are awaiting server credentials.");
  return initializeApp({
    projectId,
    credential: email && key ? cert({ projectId, clientEmail: email, privateKey: key }) : applicationDefault(),
  }, "tayo-admin");
}

export async function adminStore() {
  const app = await adminApp();
  const { getFirestore } = await import("firebase-admin/firestore");
  return getFirestore(app);
}

export async function adminAuth() {
  const app = await adminApp();
  const { getAuth } = await import("firebase-admin/auth");
  return getAuth(app);
}

export function bearerToken(request: Request) {
  const token = /^Bearer ([^\s]+)$/.exec(request.headers.get("authorization") || "")?.[1];
  if (!token) throw new AccountError(401, "Sign in to continue.");
  return token;
}

export async function requireAccount(request: Request) {
  const token = bearerToken(request);
  const auth = await adminAuth();
  let account: DecodedIdToken;
  try {
    account = await auth.verifyIdToken(token, true);
  } catch {
    throw new AccountError(401, "Your session expired. Sign in again.");
  }
  if (!studioSignInAllowed(account)) throw new AccountError(403, "Use a supported sign-in method and verify your email to continue.");
  return account;
}

export async function studioAccount(request: Request) {
  if (!studioRequiresAccount()) return null;
  if (!signInConfigured()) throw new AccountError(503, "Studio sign-in is temporarily unavailable.");
  return requireAccount(request);
}

export function accountFailure(error: unknown) {
  const expected = error instanceof AccountError;
  return Response.json({ error: expected ? error.message : "The service is temporarily unavailable." }, {
    status: expected ? error.status : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
