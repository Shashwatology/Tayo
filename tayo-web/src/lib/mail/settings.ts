export type MailEnv = Record<string, string | undefined>;

export type MailSettings = {
  host: string;
  port: number;
  /** TLS from the first byte, as on port 465. */
  secure: boolean;
  /** On a plain connection the password is sent only after STARTTLS has succeeded. */
  requireTLS: boolean;
  user: string;
  pass: string;
  from: string;
  replyTo?: string;
};

const loopback = (host: string) =>
  ["localhost", "127.0.0.1", "::1", "[::1]"].includes(host.toLowerCase());
const oneLine = (value: string | undefined) =>
  (value ?? "").replace(/[\r\n]+/g, " ").trim();

/** A single mailbox, with no room for a second recipient or a smuggled header. */
export function validAddress(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= 254 &&
    /^[^\s<>,;:"()[\]\\@]+@[^\s<>,;:"()[\]\\@]+\.[^\s<>,;:"()[\]\\@]+$/.test(value)
  );
}

/** The SMTP account this deployment sends from, or null when mail is not set up. */
export function mailSettings(env: MailEnv = process.env): MailSettings | null {
  const host = oneLine(env.SMTP_HOST);
  const user = oneLine(env.SMTP_USER);
  const raw = env.SMTP_PASS ?? "";
  if (!host || !user || !raw.trim()) return null;
  const port = Number(oneLine(env.SMTP_PORT) || 465);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
  const choice = oneLine(env.SMTP_SECURE).toLowerCase();
  const secure = choice ? choice === "true" : port === 465;
  // Google shows an app password as four spaced groups. The spaces are not part of it.
  const pass = /(^|\.)(gmail|googlemail)\.com$/i.test(host)
    ? raw.replace(/\s+/g, "")
    : raw.trim();
  const from = oneLine(env.MAIL_FROM) || `Tayo <${user}>`;
  const address = /<([^<>]+)>\s*$/.exec(from)?.[1] ?? from;
  if (!validAddress(address)) return null;
  const replyTo = oneLine(env.MAIL_REPLY_TO);
  return {
    host,
    port,
    secure,
    requireTLS: !secure && !loopback(host),
    user,
    pass,
    from,
    ...(validAddress(replyTo) ? { replyTo } : {}),
  };
}

/** Minutes between a first sign-in and the one résumé reminder. */
export function reminderMinutes(env: MailEnv = process.env) {
  const text = oneLine(env.RESUME_REMINDER_MINUTES);
  const value = Number(text);
  return text && Number.isFinite(value) && value >= 0 && value <= 10080
    ? value
    : 30;
}

/**
 * The address a request was made to, as the visitor typed it. Behind a proxy or a custom server the
 * request's own URL can name an internal host, so the forwarded host and scheme are preferred.
 */
export function seenAt(
  requestUrl: string,
  host: string | null,
  scheme: string | null,
) {
  const first = (value: string | null) => (value ?? "").split(",")[0].trim();
  try {
    const url = new URL(requestUrl);
    const name = first(host);
    if (!name || /[\s/@\\]/.test(name)) return url.origin;
    const proto = first(scheme) === "https" ? "https" : first(scheme) === "http" ? "http" : url.protocol.slice(0, -1);
    return new URL(proto + "://" + name).origin;
  } catch {
    return "";
  }
}

/** Where links in a letter point: the configured site first, then the address the request came in on. */
export function siteOrigin(requestUrl: string, env: MailEnv = process.env) {
  const configured =
    oneLine(env.TAYO_APP_ORIGIN) ||
    (env.VERCEL_PROJECT_PRODUCTION_URL
      ? "https://" + oneLine(env.VERCEL_PROJECT_PRODUCTION_URL)
      : "");
  for (const candidate of [configured, requestUrl]) {
    try {
      const url = new URL(candidate);
      if (url.protocol === "https:" || loopback(url.hostname)) return url.origin;
    } catch {}
  }
  return "";
}

/** The shared secret a scheduler presents to run the reminders. Unset means the route stays shut. */
export function schedulerAllowed(header: string | null, env: MailEnv = process.env) {
  const secret = (env.CRON_SECRET ?? "").trim();
  if (secret.length < 16 || !header) return false;
  const given = /^Bearer (\S+)$/.exec(header)?.[1] ?? "";
  if (given.length !== secret.length) return false;
  let difference = 0;
  for (let i = 0; i < secret.length; i++)
    difference |= secret.charCodeAt(i) ^ given.charCodeAt(i);
  return difference === 0;
}
