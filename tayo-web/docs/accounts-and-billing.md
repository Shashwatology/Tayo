# Accounts, subscriptions and Google Workspace

Run the web app from `tayo-web`. The local studio works immediately. Cross-device saves, Google actions, paid checkpoints and cloud InterviewShield require the operator configuration below.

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

4. Give the server identity Firestore access and permission to verify Firebase users for revocation checks. Configure the following server-only variables. The Admin SDK also supports Application Default Credentials via `GOOGLE_APPLICATION_CREDENTIALS` or a managed Cloud Run identity.

```dotenv
FIREBASE_PROJECT_ID=
FIREBASE_CLIENT_EMAIL=
FIREBASE_PRIVATE_KEY=
```

5. Deploy the included Firestore rules and index/TTL configuration using `firebase deploy --only firestore --project YOUR_TAYO_PROJECT_ID`. On a shared Firebase project merge these files with the configuration already in service. Firebase server SDKs bypass client rules. Tayo's server handlers verify Firebase ID tokens and derive the account from the verified UID.
6. Rebuild and deploy the Next.js frontend. Open `/login`, connect with a test Google account and save and restore a sample workspace from Studio. Repeat with a second account to confirm separation. The existing research dashboard uses the separate FastAPI identity system. Set `NEXT_PUBLIC_API_URL` to its deployed HTTPS origin to activate that sign-in.

### Firestore data

For the separate FastAPI research service, set `TAYO_CORS_ORIGINS` to the comma-separated HTTPS frontend origins and restart the backend. Production and staging require exact origins for cross-origin browser calls. Development accepts loopback origins on the local frontend port.

| Path | Access and use |
| --- | --- |
| `users/{uid}/workspace/current` | Owner read, save and erase. JSON snapshot capped at 380 KB by the client. |
| `users/{uid}/versions/{one,two,three}` | Owner read and erase. An active Plus entitlement allows writing these three slots. |
| `entitlements/{uid}` | Owner read. Only the backend writes subscription state. |
| `billingAccounts/{uid}`, `billingCustomers/{id}` | Server-only mapping and checkout retry state. |
| `billingEvents/{id}` | Server-only webhook receipt. The included TTL configuration uses `expiresAt`, set 32 days after processing. Verify the policy is active after deployment. |

Workspace saves are explicit. Erase workspace data removes the current save and all checkpoints. The cloud snapshot contains the profile and resume text included in the user's studio state. Billing lifecycle records are separate for reconciliation. Revoking a Google grant on the Google Account permissions page stops further Gmail or Calendar access.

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
| GET `/api/billing/price` | Active configured price | Minor units and currency |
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

Implementation references: [Google sign-in](https://firebase.google.com/docs/auth/web/google-signin), [Firestore rules testing](https://firebase.google.com/docs/rules/unit-tests), [Stripe subscriptions](https://docs.stripe.com/billing/subscriptions/build-subscriptions), [Stripe signed webhooks](https://docs.stripe.com/webhooks/signature), [Gmail message search](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/list), [Calendar events](https://developers.google.com/workspace/calendar/api/v3/reference/events/insert).
