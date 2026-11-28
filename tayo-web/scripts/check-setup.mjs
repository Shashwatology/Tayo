// Says what this machine's settings can and cannot do, by actually trying each outside service.
// It prints names and results only, never a key, a password or a token.
//
//   npm run check:setup                       read-only checks
//   npm run check:setup -- --fix              also: authorise the site's hostname for sign-in, publish the Firestore rules
//   npm run check:setup -- --site https://tayo-topaz.vercel.app
//   npm run check:setup -- --mail-to you@example.com      send one real welcome letter over SMTP
//   npm run check:setup -- --claude           one small paid request to Claude
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import { createTransport } from "nodemailer";
import { signInConfigured } from "../src/lib/account/gate.ts";
import { mailSettings, reminderMinutes, validAddress } from "../src/lib/mail/settings.ts";
import { welcomeLetter } from "../src/lib/mail/letters.ts";

const web = resolve(dirname(fileURLToPath(import.meta.url)), "..");
nextEnv.loadEnvConfig(web, true, { info() {}, error() {} });

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const value = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const fix = flag("--fix");
const site = value("--site") || process.env.TAYO_APP_ORIGIN || "https://tayo-topaz.vercel.app";
const env = process.env;
const results = [];
const say = (state, title, detail = "") => {
  results.push(state);
  console.log(`${{ ok: "  ok   ", no: "  NO   ", skip: "  --   ", done: "  done " }[state]} ${title}${detail ? "\n         " + detail : ""}`);
};
const codeOf = (error) =>
  [error?.code, error?.responseCode, error?.status].filter((part) => part !== undefined).join("/") || error?.constructor?.name || "unknown";
const missing = (names) => names.filter((name) => !env[name]?.trim());

console.log("\nTayo setup check\n");

// 1. Sign-in settings
const web4 = ["NEXT_PUBLIC_FIREBASE_API_KEY", "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN", "NEXT_PUBLIC_FIREBASE_PROJECT_ID", "NEXT_PUBLIC_FIREBASE_APP_ID"];
const admin2 = ["FIREBASE_CLIENT_EMAIL", "FIREBASE_PRIVATE_KEY"];
const lacking = [...missing(web4), ...missing(admin2)];
const configured = signInConfigured({ ...Object.fromEntries([...web4, ...admin2, "GOOGLE_APPLICATION_CREDENTIALS", "K_SERVICE"].map((name) => [name, env[name]])) });
if (configured) say("ok", "Sign-in settings are complete", "The studio opens only after Google sign-in.");
else say("no", "Sign-in settings are incomplete", "Missing: " + lacking.join(", ") + ". Until then the studio opens without an account and no mail is sent.");

// The browser signs in to one project and the server checks that sign-in against one project. They must be the same.
const browserProject = env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim();
const serverProject = env.FIREBASE_PROJECT_ID?.trim();
if (browserProject && serverProject && browserProject !== serverProject)
  say("no", "The web config and the Admin key are for different Firebase projects", `${browserProject} in the browser, ${serverProject} on the server. Every sign-in would be refused. Take both from one project.`);

// 2. Firebase itself
const projectId = serverProject || browserProject;
let token;
if (!missing(admin2).length && projectId) {
  const { cert, initializeApp } = await import("firebase-admin/app");
  let app;
  let credential;
  try {
    credential = cert({ projectId, clientEmail: env.FIREBASE_CLIENT_EMAIL, privateKey: env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n") });
    app = initializeApp({ projectId, credential }, "tayo-check");
  } catch {
    say("no", "The Firebase Admin key cannot be read", "In a .env file FIREBASE_PRIVATE_KEY must be one line in double quotes, with \\n where the key's line breaks were. A key pasted across several lines is read only up to its first line.");
  }
  if (app) {
    try {
      token = (await credential.getAccessToken()).access_token;
      say("ok", "The Firebase Admin key is accepted by Google", "Project " + projectId + ".");
    } catch (error) {
      say("no", "The Firebase Admin key was refused", "Code " + codeOf(error) + ". Generate a new private key under Project settings, Service accounts.");
    }
  }
  if (token) {
    const { getAuth } = await import("firebase-admin/auth");
    try {
      await getAuth(app).listUsers(1);
      say("ok", "Firebase Authentication answers", "The server can verify sign-ins and create sessions.");
    } catch (error) {
      say("no", "Firebase Authentication did not answer", "Code " + codeOf(error) + ". Open Authentication in the Firebase console and press Get started.");
    }
    // No quota-project header: a service account is billed to its own project, and the Admin SDK's
    // account is not allowed to name one.
    const google = (path, init) => fetch("https://identitytoolkit.googleapis.com/admin/v2/projects/" + projectId + path, {
      ...init, headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    });
    try {
      const provider = await google("/defaultSupportedIdpConfigs/google.com");
      const body = await provider.json();
      if (provider.ok && body.enabled) say("ok", "Google is enabled as a sign-in method");
      else say("no", "Google is not enabled as a sign-in method", "Firebase console, Authentication, Sign-in method, Google, Enable, Save.");
      const config = await google("/config");
      const settings = await config.json();
      const host = new URL(site).hostname;
      const domains = settings.authorizedDomains ?? [];
      if (!config.ok) say("no", "The list of authorised sign-in domains could not be read", "HTTP " + config.status);
      else if (domains.includes(host)) say("ok", host + " is authorised for sign-in");
      else if (fix) {
        const change = await google("/config?updateMask=authorizedDomains", { method: "PATCH", body: JSON.stringify({ authorizedDomains: [...domains, host] }) });
        if (change.ok) say("done", host + " was added to the authorised sign-in domains");
        else say("no", host + " could not be added to the authorised sign-in domains", "HTTP " + change.status + ". Add it by hand: Authentication, Settings, Authorised domains.");
      } else say("no", host + " is not authorised for sign-in", "Run again with --fix, or add it under Authentication, Settings, Authorised domains.");
    } catch (error) {
      say("no", "The sign-in configuration could not be read", "Code " + codeOf(error));
    }
    const { getFirestore } = await import("firebase-admin/firestore");
    try {
      await getFirestore(app).collection("accounts").limit(1).get();
      say("ok", "Firestore answers", "Account mail records can be kept.");
      if (fix) {
        try {
          const { getSecurityRules } = await import("firebase-admin/security-rules");
          await getSecurityRules(app).releaseFirestoreRulesetFromSource(readFileSync(resolve(web, "firestore.rules"), "utf8"));
          say("done", "The Firestore rules in firestore.rules were published");
        } catch (error) {
          say("no", "The Firestore rules could not be published", "Code " + codeOf(error) + ". Paste firestore.rules into Firestore, Rules, Publish.");
        }
      }
    } catch (error) {
      say("no", "Firestore did not answer", "Code " + codeOf(error) + ". Firebase console, Firestore Database, Create database (Native mode). Without it no letter is sent.");
    }
  }
} else say("skip", "Firebase was not contacted", "There is no Admin key to try.");

// 3. Mail
const mail = mailSettings(env);
if (!mail) say("no", "Mail is not set up", "Missing: " + (missing(["SMTP_HOST", "SMTP_USER", "SMTP_PASS"]).join(", ") || "a valid port or sender line") + ". Tayo sends no email until then.");
else {
  const transport = createTransport({
    host: mail.host, port: mail.port, secure: mail.secure, requireTLS: mail.requireTLS,
    auth: { user: mail.user, pass: mail.pass }, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 20000,
  });
  try {
    await transport.verify();
    say("ok", "The SMTP server accepted the login", `${mail.host}:${mail.port}, ${mail.secure ? "TLS from the start" : mail.requireTLS ? "STARTTLS required" : "plain, this machine only"}.`);
    const to = value("--mail-to");
    if (to !== undefined) {
      if (!validAddress(to)) say("no", "--mail-to needs one plain address");
      else {
        const info = await transport.sendMail({
          from: mail.from, to, replyTo: mail.replyTo,
          ...welcomeLetter({ name: "", origin: site, reminderMinutes: reminderMinutes(env) }),
          headers: { "X-Tayo-Letter": "welcome", "Auto-Submitted": "auto-generated" },
        });
        say(info.accepted?.length ? "done" : "no", "A welcome letter was handed to the SMTP server", "Message id " + info.messageId);
      }
    }
  } catch (error) {
    say("no", "The SMTP server refused", "Code " + codeOf(error) + (codeOf(error).includes("EAUTH") ? ". For Gmail this must be an app password, with 2-Step Verification on." : "."));
  } finally {
    transport.close();
  }
}

// 4. The reminder's scheduler
if ((env.CRON_SECRET ?? "").trim().length >= 16) say("ok", "The scheduler secret is set", `Reminders go out ${reminderMinutes(env)} minutes after a first sign-in, when something calls /api/cron/resume-reminders with it.`);
else say("no", "The scheduler secret is missing or shorter than 16 characters", "Set CRON_SECRET. Until then the reminder route answers 401 to everyone.");

// 5. Claude
if (!env.ANTHROPIC_API_KEY?.trim()) say("no", "Claude is off", "ANTHROPIC_API_KEY is not set. The studio keeps its built-in drafts.");
else if (!flag("--claude")) say("skip", "Claude has a key", "Add --claude to send one small paid request and prove it.");
else {
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const { MODEL } = await import("../src/lib/ai/tasks.ts");
  try {
    const reply = await new Anthropic({ apiKey: env.ANTHROPIC_API_KEY.trim(), maxRetries: 0, timeout: 30000 }).messages.create({
      model: MODEL, max_tokens: 16, messages: [{ role: "user", content: "Reply with the single word: ready" }],
    });
    say("ok", "Claude answered", "Model " + reply.model + ".");
  } catch (error) {
    say("no", "Claude refused", "Code " + codeOf(error) + ". Check the key, its workspace's credit and its access to the model.");
  }
}

const problems = results.filter((state) => state === "no").length;
console.log(problems ? `\n${problems} thing${problems === 1 ? "" : "s"} to sort out.\n` : "\nEverything that was checked works.\n");
process.exit(problems ? 1 : 0);
