import test from "node:test";
import assert from "node:assert/strict";
import {
  adminCredentials, googleAccount, loginPath, pathWithQuery, recentSignIn, safeNext,
  sessionCookie, sessionCookieOptions, sessionSeconds, signInConfigured,
} from "../src/lib/account/gate.ts";

const web = {
  NEXT_PUBLIC_FIREBASE_API_KEY: "key", NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "example.firebaseapp.com",
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: "example", NEXT_PUBLIC_FIREBASE_APP_ID: "app",
};
const serviceAccount = { FIREBASE_CLIENT_EMAIL: "server@example.iam.gserviceaccount.com", FIREBASE_PRIVATE_KEY: "pem" };

test("sign-in is required only when the web config and the admin credentials are both complete", () => {
  assert.equal(signInConfigured({}), false);
  assert.equal(signInConfigured(web), false);
  assert.equal(signInConfigured(serviceAccount), false);
  assert.equal(signInConfigured({ ...web, ...serviceAccount }), true);
  for (const name of Object.keys(web)) {
    assert.equal(signInConfigured({ ...web, ...serviceAccount, [name]: "" }), false, name);
  }
  assert.equal(signInConfigured({ ...web, FIREBASE_CLIENT_EMAIL: serviceAccount.FIREBASE_CLIENT_EMAIL }), false);
  assert.equal(signInConfigured({ ...web, FIREBASE_PRIVATE_KEY: serviceAccount.FIREBASE_PRIVATE_KEY }), false);
  assert.equal(signInConfigured({ ...web, GOOGLE_APPLICATION_CREDENTIALS: "/run/secrets/service-account.json" }), true);
  assert.equal(signInConfigured({ ...web, K_SERVICE: "tayo-web" }), true);
});

test("a deployment with no Firebase environment keeps the studio open", () => {
  const names = [...Object.keys(web), ...Object.keys(serviceAccount), "GOOGLE_APPLICATION_CREDENTIALS", "K_SERVICE"];
  const saved = names.map(name => [name, process.env[name]]);
  for (const name of names) delete process.env[name];
  try {
    assert.equal(signInConfigured(), false);
    assert.equal(adminCredentials(process.env), false);
  } finally {
    for (const [name, value] of saved) if (value !== undefined) process.env[name] = value;
  }
});

test("the destination after sign-in stays on this site and on a listed page", () => {
  for (const [given, expected] of [
    ["/studio", "/studio"],
    ["/studio?tab=agents", "/studio?tab=agents"],
    ["/studio?tab=agents&source=handoff", "/studio?tab=agents&source=handoff"],
    ["/studio/", "/studio/"],
    ["/studio/x?y=1#z", "/studio/x?y=1"],
    ["/plans?checkout=complete", "/plans?checkout=complete"],
    ["/shield", "/shield"],
  ]) assert.equal(safeNext(given), expected, given);
  for (const given of [
    undefined, null, "", 7, ["/plans"], "studio", " /plans", "/", "/login?next=/plans", "/dashboard", "/studiox", "/plans.evil",
    "/STUDIO", "//evil.example/plans", "/\\evil.example/plans", "\\/evil.example/plans", "https://evil.example/plans",
    "javascript:alert(1)", "/plans/../dashboard", "/plans/%2e%2e/dashboard", "/plans@evil.example", "/\t/evil.example/plans",
  ]) assert.equal(safeNext(given), "/studio", String(given));
});

test("the sign-in address carries the requested page and its query", () => {
  assert.equal(loginPath("/studio"), "/login?next=/studio");
  assert.equal(loginPath("/studio?tab=agents&x=a b#c"), "/login?next=/studio%3Ftab%3Dagents%26x%3Da%20b%23c");
  assert.equal(pathWithQuery("/studio", {}), "/studio");
  assert.equal(pathWithQuery("/studio", { tab: "agents", skipped: undefined, tag: ["a", "b&c"] }), "/studio?tab=agents&tag=a&tag=b%26c");
  for (const page of ["/studio", "/studio?tab=agents", "/studio?tab=agents&note=a%26b+c", "/plans?checkout=complete"]) {
    const address = new URL(loginPath(page), "https://tayo.example");
    assert.equal(address.pathname, "/login");
    assert.equal(safeNext(address.searchParams.get("next")), page);
  }
});

test("the session cookie is server-only, same-site and lasts five days", () => {
  assert.equal(sessionCookie, "__session");
  assert.equal(sessionSeconds, 432000);
  assert.deepEqual(sessionCookieOptions(true), { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 432000 });
  assert.equal(sessionCookieOptions(false).secure, false);
});

test("a session needs a Google sign-in from the last five minutes", () => {
  const now = Date.parse("2026-11-27T12:00:00Z");
  const seconds = now / 1000;
  assert.equal(recentSignIn(seconds, now), true);
  assert.equal(recentSignIn(seconds - 299, now), true);
  assert.equal(recentSignIn(seconds - 300, now), false);
  assert.equal(recentSignIn(seconds - 86400, now), false);
  assert.equal(recentSignIn(undefined, now), false);
  assert.equal(recentSignIn(String(seconds), now), false);
  assert.equal(googleAccount({ firebase: { sign_in_provider: "google.com" } }), true);
  assert.equal(googleAccount({ firebase: { sign_in_provider: "password" } }), false);
  assert.equal(googleAccount({ firebase: { sign_in_provider: "anonymous" } }), false);
  assert.equal(googleAccount({}), false);
});
