/**
 * The public address of this site. On Vercel the production domain is preferred to the address of one
 * deployment, which sits behind Vercel's own sign-in and cannot be fetched by a link preview.
 */
export function siteUrl(env: Record<string, string | undefined> = process.env) {
  const candidates = [
    env.TAYO_APP_ORIGIN,
    env.VERCEL_PROJECT_PRODUCTION_URL && "https://" + env.VERCEL_PROJECT_PRODUCTION_URL,
    env.VERCEL_URL && "https://" + env.VERCEL_URL,
  ];
  for (const candidate of candidates) {
    try {
      if (candidate) return new URL(candidate.trim()).origin;
    } catch {}
  }
  return "http://localhost:3000";
}
