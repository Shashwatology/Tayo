import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { AccountError, adminAuth, bearerToken, requireAccount } from "./server";
import { studioRole } from "./access";
import { recentSignIn, sessionCookie, sessionCookieOptions, sessionSeconds, signInConfigured, studioSignInAllowed } from "./gate";

const cookieOptions = () => sessionCookieOptions(process.env.NODE_ENV === "production");

/** The signed-in account behind this request's session cookie, verified with Firebase and checked for revocation. */
export const sessionAccount = cache(async () => {
  if (!signInConfigured()) return null;
  const value = (await cookies()).get(sessionCookie)?.value;
  if (!value) return null;
  try {
    const account = await (await adminAuth()).verifySessionCookie(value, true);
    return studioSignInAllowed(account) ? { uid: account.uid, role: studioRole(account, process.env) } : null;
  } catch {
    return null;
  }
});

export async function openSession(request: Request) {
  if (!signInConfigured()) throw new AccountError(503, "Sign-in is not set up on this deployment.");
  try {
    const claims = await requireAccount(request);
    if (!recentSignIn(claims.auth_time, Date.now())) throw new AccountError(401, "Sign in again to continue.");
    const value = await (await adminAuth()).createSessionCookie(bearerToken(request), { expiresIn: sessionSeconds * 1000 });
    (await cookies()).set(sessionCookie, value, cookieOptions());
    return claims;
  } catch (error) {
    if (error instanceof AccountError) throw error;
    // The code alone: enough to tell a bad credential from a missing permission, and never a token.
    console.error("Tayo could not create a session cookie:", typeof error === "object" && error && "code" in error ? String(error.code) : "unknown");
    throw new AccountError(503, "Tayo could not start your session. Try again in a moment.");
  }
}

export async function closeSession() {
  (await cookies()).set(sessionCookie, "", { ...cookieOptions(), maxAge: 0 });
}
