export type DeploymentEnv = Record<string, string | undefined>;

export function isHostedVercel(env: DeploymentEnv) {
  return env.VERCEL_ENV === "production" || env.VERCEL_ENV === "preview";
}

export const sessionCookie = "__session";
export const sessionSeconds = 60 * 60 * 24 * 5;
const recentSignInSeconds = 5 * 60;
const destinations = ["/studio", "/plans", "/shield", "/operations"];
const base = "https://tayo.invalid";

// The names are spelled out so a build inlines the public values here exactly as it does in the browser bundle.
const deployment = (): DeploymentEnv => ({
  NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  NEXT_PUBLIC_FIREBASE_APP_ID: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  FIREBASE_CLIENT_EMAIL: process.env.FIREBASE_CLIENT_EMAIL,
  FIREBASE_PRIVATE_KEY: process.env.FIREBASE_PRIVATE_KEY,
  GOOGLE_APPLICATION_CREDENTIALS: process.env.GOOGLE_APPLICATION_CREDENTIALS,
  K_SERVICE: process.env.K_SERVICE,
});

export function adminCredentials(env: DeploymentEnv) {
  return Boolean((env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY) || env.GOOGLE_APPLICATION_CREDENTIALS || env.K_SERVICE);
}

/** Server only. Whether both Firebase browser settings and Admin credentials are present. */
export function signInConfigured(env: DeploymentEnv = deployment()) {
  return Boolean(env.NEXT_PUBLIC_FIREBASE_API_KEY && env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN &&
    env.NEXT_PUBLIC_FIREBASE_PROJECT_ID && env.NEXT_PUBLIC_FIREBASE_APP_ID) && adminCredentials(env);
}

export function studioRequiresAccount(env?: DeploymentEnv) {
  const settings = env ?? process.env;
  return isHostedVercel(settings) ||
    settings.TAYO_REQUIRE_STUDIO_SIGN_IN === "true" || signInConfigured(env);
}

export function sessionCookieOptions(secure: boolean) {
  return { httpOnly: true, secure, sameSite: "lax" as const, path: "/", maxAge: sessionSeconds };
}

export function recentSignIn(authTime: unknown, now: number) {
  return typeof authTime === "number" && now / 1000 - authTime < recentSignInSeconds;
}

export type IdentityClaims = {
  firebase?: { sign_in_provider?: string };
  email_verified?: boolean;
};

export function googleAccount(claims: IdentityClaims) {
  return claims.firebase?.sign_in_provider === "google.com";
}

export function studioSignInAllowed(claims: IdentityClaims) {
  const provider = claims.firebase?.sign_in_provider;
  return googleAccount(claims) ||
    (claims.email_verified === true && (provider === "github.com" || provider === "password"));
}

export function safeNext(value: unknown) {
  if (typeof value !== "string" || !value.startsWith("/")) return destinations[0];
  let url: URL;
  try { url = new URL(value, base); } catch { return destinations[0]; }
  const listed = destinations.some(path => url.pathname === path || url.pathname.startsWith(path + "/"));
  return url.origin === base && listed ? url.pathname + url.search : destinations[0];
}

export function pathWithQuery(path: string, params: Record<string, string | string[] | undefined>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    for (const item of [value].flat()) if (item !== undefined) query.append(key, item);
  }
  const text = query.toString();
  return text ? path + "?" + text : path;
}

export function loginPath(next: string) {
  return "/login?next=" + encodeURIComponent(next).replace(/%2F/g, "/");
}
