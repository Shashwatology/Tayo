# Accounts, subscriptions and Google Workspace

Run the web app from `tayo-web`. With no Firebase configuration the studio opens straight away and says that sign-in is not set up. Once sign-in is configured, the studio opens only after Google sign-in. See [Studio sign-in](#studio-sign-in). Cross-device saves, Google actions, paid checkpoints and cloud InterviewShield require the operator configuration below.

## Activate Firebase

1. Create or select the Tayo Firebase project, register a web app and enable Google in Authentication → Sign-in method. Add the real deployment hostname to Authorized domains.
2. Create the default Firestore database in Native mode. Choose the region appropriate for the pilot before creating the database. Firebase Authentication, Stripe and other services have independent geographic terms.
3. Configure these public web-app identifiers **at build time** in your Vercel project.

```dotenv
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
```

4. Give the server identity Firestore access, permission to verify Firebase users for revocation checks and permission to create session cookies. Configure the following server-only variables. The Admin SDK also supports Application Default Credentials via `GOOGLE_APPLICATION_CREDENTIALS` or a managed Cloud Run identity.

```dotenv
FIREBASE_PROJECT_ID=
FIREBASE_CLIENT_EMAIL=
FIREBASE_PRIVATE_KEY=
```

   These are `project_id`, `client_email` and `private_key` from the service-account file that Project settings → Service accounts → Generate new private key downloads. In a `.env` file write the private key on one line in double quotes, with `\n` where its line breaks are. A key pasted across several lines is read only up to its first line, and sign-in then answers 503. Vercel's settings page accepts either form. The web config and the key must come from the same Firebase project, or every sign-in is refused.

   `npm run check:setup` in `tayo-web` tries the values in `.env.local` against each service and says what is missing or refused: a key that cannot be read, two different projects, whether Google is enabled as a sign-in method, whether the site's hostname is authorised, whether Firestore answers, the SMTP login and the scheduler secret. It prints no secret. With `-- --fix` it also authorises the hostname and publishes `firestore.rules`.

5. Deploy the included Firestore rules and index/TTL configuration using `firebase deploy --only firestore --project YOUR_TAYO_PROJECT_ID`. On a shared Firebase project merge these files with the configuration already in service. Firebase server SDKs bypass client rules. Tayo's server handlers verify Firebase ID tokens and derive the account from the verified UID.
6. Rebuild and deploy the Next.js frontend. Open `/login`, connect with a test Google account and save and restore a sample workspace from Studio. Repeat with a second account to confirm separation. The existing research dashboard uses the separate FastAPI identity system. Set `NEXT_PUBLIC_API_URL` to its deployed HTTPS origin to activate that sign-in.

### Firestore data

For the separate FastAPI research service, set `TAYO_CORS_ORIGINS` to the comma-separated HTTPS frontend origins and restart the backend. Production and staging require exact origins for cross-origin browser calls. Development accepts loopback origins on the local frontend port.

| Path | Access and use |
| --- | --- |
| `users/{uid}/workspace/current` | Owner read, save and erase. JSON snapshot capped at 380 KB by the client. |
| `users/{uid}/versions/{one,two,three}` | Owner read and erase. An active Plus entitlement allows writing these three slots. |
| `entitlements/{uid}` | Owner read. Only the backend writes subscription state. |
| `accounts/{uid}` | Server-only. The account's Google address and name, and which letters have gone out. See [mail.md](mail.md). |
| `aiUsage/{uid}` | Server-only. The UTC day and how many Claude requests the account started on it, for the daily limit. See [ai.md](ai.md#daily-limit-per-account). |
| `shieldRooms/{id}` | Server-only. One shared InterviewShield room: the host's uid, a hash of the candidate's invite key, the meeting link and the session record. The host account and the holder of the invite key can read it and take their own steps. Only the host account can delete it: a delete made with the invite key is refused with 403. The server stops serving a room seven days after it was created, and the included TTL configuration removes it by `expiresAt`. |
| `billingAccounts/{uid}`, `billingCustomers/{id}` | Server-only mapping and checkout retry state. |
| `billingEvents/{id}` | Server-only webhook receipt. The included TTL configuration uses `expiresAt`, set 32 days after processing. Verify the policy is active after deployment. |

Workspace saves are explicit. Erase workspace data removes the current save and all checkpoints. The cloud snapshot contains the profile and resume text included in the user's studio state. Billing lifecycle records are separate for reconciliation. Revoking a Google grant on the Google Account permissions page stops further Gmail or Calendar access.

## Studio sign-in

Where sign-in is configured, `/studio` and every path under it open only after the visitor has signed in with Google.

1. A request for `/studio` without a session cookie is sent to `/login?next=…` by `src/proxy.ts`. The address asked for, including its query, is kept in `next`.
2. On `/login`, Continue with Google opens the Firebase pop-up. The browser then posts its Firebase ID token to `/api/auth/session`. The server verifies the token with revocation checking, requires a Google sign-in made within the last five minutes and exchanges it for a Firebase session cookie named `__session`: HTTP-only, `SameSite=Lax`, path `/`, `Secure` in production builds, valid for five days.
3. The browser is taken to `next` only after that request has succeeded. `next` is limited to `/studio`, `/plans` and `/shield` on the same site. Anything else becomes `/studio`.
4. The Studio page verifies the cookie with Firebase on each request, again with revocation checking, before it renders. A missing, expired, revoked or forged cookie is sent back to `/login`. A visitor who already holds a valid session and opens `/login` is sent on to `next`.
5. Sign out, in Studio under Account & data or on `/login`, clears the cookie and then signs the browser out of Firebase. If the Firebase client reports no user, or a different user from the session, while the Studio is open, the Studio ends the session and returns to `/login`.

| Method and route | Requirement | Response |
| --- | --- | --- |
| POST `/api/auth/session` | Firebase ID token in Authorization bearer header, from a Google sign-in in the last five minutes | Sets the session cookie. After the response, the first sign-in is sent a welcome letter where mail is set up ([mail.md](mail.md)) |
| DELETE `/api/auth/session` | None | Clears the session cookie |

Signing out clears the cookie in that browser. It does not revoke the account's other sessions. A session ends everywhere when its five days are over, when the account is disabled or when its refresh tokens are revoked in Firebase.

### When sign-in is required

Sign-in is required only where it can work. `signInConfigured` in `src/lib/account/gate.ts` is the single rule, read by the proxy, the Studio page, the sign-in page and the session route. It is true when both of these are present:

- all four `NEXT_PUBLIC_FIREBASE_*` values, and
- Admin credentials: `FIREBASE_CLIENT_EMAIL` with `FIREBASE_PRIVATE_KEY`, or `GOOGLE_APPLICATION_CREDENTIALS`, or a Cloud Run service identity.

If either part is missing, the studio opens without asking for an account, as it did before. `/login` keeps its Continue on this device link, and the studio shows a notice that sign-in is not set up, or only partly set up, on this deployment. To stop requiring sign-in on a deployment, remove one of the two parts and redeploy. There is no separate switch.

The public values are compiled into the browser bundle, so they must be set when `next build` runs. The Admin credentials are read when the server runs. If the public values are supplied only at run time, the server requires sign-in but the browser bundle cannot start it. `/login` then says the build has no Firebase web configuration, and the studio stays closed until the app is rebuilt with the values set.

### Before switching it on

- In the Firebase console, Google must be enabled under Authentication → Sign-in method, and the hostname people use must be listed under Authentication → Settings → Authorized domains. Without both, the pop-up fails and nobody can reach the studio. This applies to every hostname that serves a configured build, preview deployments included. Authorise the hostname, or leave the Admin credentials out of that environment so its studio stays open.
- Serve production over HTTPS. A production build marks the cookie `Secure`.
- The server identity must be allowed to create session cookies and to read users. The service account Firebase generates for the Admin SDK can do both. A custom identity needs the `firebaseauth.users.createSession` and `firebaseauth.users.get` permissions, which the Firebase Authentication Admin role includes.
- After deploying, open `/studio` in a private window. It should land on `/login?next=/studio`. Sign in with Google, confirm the studio opens, then sign out under Account & data and confirm `/studio` asks for sign-in again.

## Activate monthly subscriptions

1. Create an active, licensed, per-unit monthly recurring **INR** Stripe Price. The checkout reads the price from Stripe. ₹499/month is a proposed pilot price while billing is unconfigured.
2. Enable the customer portal and its cancellation/payment update options. Use test mode first. Supply server variables:

```dotenv
STRIPE_SECRET_KEY=
STRIPE_PLUS_PRICE_ID=
STRIPE_PLUS_LEGACY_PRICE_IDS=
STRIPE_WEBHOOK_SECRET=
TAYO_APP_ORIGIN=https://your-tayo-domain.example
```

3. In Stripe, add a signed webhook endpoint at `/api/billing/webhook`. Select snapshot events for `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.paused` and `customer.subscription.resumed`. Use the signing secret belonging to that exact endpoint and mode.
4. In test mode, subscribe a signed-in account, verify its entitlement changes to `plus`, write a checkpoint, then cancel through the customer portal. A subscription with a scheduled cancellation remains active until its paid period ends. After cancellation, the owner can recover or erase existing checkpoints.
5. Replay a signed test event and verify it produces one receipt. Delivery order can vary. Tayo derives the entitlement from the current Stripe state and the server's customer mapping. The checkout success URL grants no privileges.

| Method and route | Requirement | Response |
| --- | --- | --- |
| GET `/api/billing/price` | None | `configured: true` with minor units and currency when a live price is set up. `configured: false` with a reason, and status 200, when billing is not set up: that is an expected state, not an error. A 5xx only when Stripe cannot be reached |
| POST `/api/billing/checkout` | Firebase ID token in Authorization bearer header | Server-created Stripe-hosted URL |
| POST `/api/billing/portal` | Firebase identity with a billing customer | Stripe portal URL |
| POST `/api/billing/webhook` | Valid Stripe signature over the original request body | Receipt acknowledgement |

Use the same dedicated Stripe Product for future Plus prices. Accounts retain access under earlier prices for that product. If a previous Plus price belonged to a different Stripe Product, include its ID in the optional comma-separated `STRIPE_PLUS_LEGACY_PRICE_IDS`. Tayo reads paginated subscription history and line items for each customer.

The app creates one customer mapping per account, reuses an open checkout intent and routes existing subscriptions to the portal. External Stripe calls use bounded timeouts and SDK retries. Set the Stripe webhook destination to retry failed deliveries and monitor the delivery dashboard.

## Activate Gmail and Calendar

Enable Gmail API and Google Calendar API in the Firebase project's Google Cloud console. Configure the OAuth consent screen, consent-domain verification, support and privacy details. Configure test users while Google OAuth is in testing mode. Request verification for any production audience and restricted or sensitive scopes Google requires.

| User action | Incremental scope | Result |
| --- | --- | --- |
| Check Gmail | `gmail.readonly` | Searches the last 90 days for a selected company. Reads subject and sender headers from up to 12 messages. The user reviews a proposed tracker update. |
| Approve and send email | `gmail.send` | Sends the recipient, subject and reviewed message shown in the form. |
| Add to Google Calendar | `calendar.events.owned` | Creates a private one-hour event on the user's primary calendar, with no invitees. |

The browser obtains a short-lived Google access token for the selected action. Tayo's database and server receive no Google access tokens, mail content or refresh tokens. Gmail status checks run when requested. In ambiguous cases, the candidate confirms the correct company, role and stage.

## Local verification

With Node 24, JDK 21+ and Firebase CLI available, run the following from `tayo-web`.

```sh
firebase emulators:exec --only firestore --project demo-tayo-account-test "node --test scripts/test-account-rules.mjs"
npm run build
firebase emulators:exec --only auth,firestore --project demo-tayo-account-test "node --test scripts/test-cloud-http.mjs"
```

These tests require loopback emulators. They cover guest and cross-account access, valid saves, invalid data, Plus-only writes, downgrade recovery, erasure and transaction retries. HTTP tests start the production Next.js bundle on a temporary loopback port. They exercise Stripe signature checks and a complete Shield session with a pilot host, an unrelated account and a candidate invite. The tests use a fixed demo project and temporary test credentials.

The Studio sign-in check needs only Node and a build. Run it after `npm run build`.

```sh
npm run test:gate
```

It starts the production bundle with sign-in configured and a local stand-in for the two Firebase Auth calls the Admin SDK makes. It checks that a signed-out request for `/studio` is redirected to `/login?next=/studio`, that only a recent Google sign-in receives a session, that the session opens the studio, that the Claude routes under `/api/studio/ai` answer for themselves instead of redirecting to sign-in, and that sign-out, revocation and missing credentials behave as described under [Studio sign-in](#studio-sign-in). It does not run the Google pop-up or the Firebase Auth emulator.

Implementation references: [Google sign-in](https://firebase.google.com/docs/auth/web/google-signin), [Firestore rules testing](https://firebase.google.com/docs/rules/unit-tests), [Stripe subscriptions](https://docs.stripe.com/billing/subscriptions/build-subscriptions), [Stripe signed webhooks](https://docs.stripe.com/webhooks/signature), [Gmail message search](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/list), [Calendar events](https://developers.google.com/workspace/calendar/api/v3/reference/events/insert).
