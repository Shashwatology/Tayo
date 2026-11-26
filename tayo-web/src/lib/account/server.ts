import "server-only";
import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

export class AccountError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

function adminApp() {
  const current = getApps().find(app => app.name === "tayo-admin");
  if (current) return current;
  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!projectId) throw new AccountError(503, "Cloud accounts are awaiting activation.");
  const email = process.env.FIREBASE_CLIENT_EMAIL;
  const key = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if ((!email || !key) && !process.env.GOOGLE_APPLICATION_CREDENTIALS && !process.env.K_SERVICE) {
    throw new AccountError(503, "Cloud accounts are awaiting server credentials.");
  }
  return initializeApp({
    projectId,
    credential: email && key ? cert({ projectId, clientEmail: email, privateKey: key }) : applicationDefault(),
  }, "tayo-admin");
}

export const adminStore = () => getFirestore(adminApp());

export async function requireAccount(request: Request) {
  const token = /^Bearer ([^\s]+)$/.exec(request.headers.get("authorization") || "")?.[1];
  if (!token) throw new AccountError(401, "Sign in to continue.");
  const auth = getAuth(adminApp());
  try {
    return await auth.verifyIdToken(token, true);
  } catch {
    throw new AccountError(401, "Your session expired. Sign in again.");
  }
}

export function accountFailure(error: unknown) {
  const expected = error instanceof AccountError;
  return Response.json({ error: expected ? error.message : "The service is temporarily unavailable." }, {
    status: expected ? error.status : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
