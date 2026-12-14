# Tayo release handover

Continue on `fix/tayo-release-readiness` in `Shashwatology/Tayo`, [PR #20](https://github.com/Shashwatology/Tayo/pull/20). Run `git status --short --branch` and `git log -5 --oneline` before editing. This chat validated the sign-in and paid access code, the original résumé workflow and local provider substitutes. The existing site was on `main` at `e41d229` at the audit checkpoint. See [PRODUCTION_STATUS.md](PRODUCTION_STATUS.md) for evidence by environment.

## Order of remaining checks

On 4 December 2026 Google declined the owner's request for one additional free project, saying quota was available. The same owner's Google Cloud Resource Manager still showed ten projects and redirected Create project to “Increase Project Limit.” Firebase also blocked creation. No staging project was created. The owner can designate an existing unused project by ID or resolve the quota discrepancy with Google. The homepage navbar change has a separate release in [PR #21](https://github.com/Shashwatology/Tayo/pull/21).

1. Check the PR's latest release checks and Vercel Preview. Preview needs a separate Firebase project for disposable accounts and Stripe test data. Configure Firebase browser and Admin settings and authorize the Preview hostname for that project. Verify Google, GitHub and password sign-in, including new email verification, password reset, session refresh, signed-in job research, and a denied student visit to `/operations`. Firebase production has email enumeration protection enabled. Before exposing email registration, enforce the 15-character new-password minimum in Firebase as well as the form. The current Firebase policy is set to Notify with a six-character minimum.
2. The intended operator was verified as a Firebase project Owner with a matching Google account in Authentication. Set exact UIDs in server-only `TAYO_OWNER_UID` and `TAYO_DEVELOPER_UIDS` as authorized. Verify both Tayo roles through a verified Google session and verify that an ordinary student gets 404 from `/operations`. Diagnostics currently exposes configuration status. Account, subscription and workflow management screens remain incomplete.
3. Connect Stripe test mode first. The app reads `STRIPE_SECRET_KEY`, `STRIPE_PLUS_PRICE_ID`, `STRIPE_WEBHOOK_SECRET` and the secure `TAYO_APP_ORIGIN`. Verify a monthly INR price, Checkout, verified webhook reconciliation, a saved checkpoint, cancellation and expired-access denial before live configuration. Existing entitlement records without `accessUntil` need a Stripe reconciliation before they can pass the new rules. Deploy the branch's Firestore Rules during rollout.
4. Add the project's Anthropic key to the scoped Vercel configuration. Use an approved operator identity and a synthetic résumé to validate a draft, evidence-based tailoring and prep. Verify the actual response and request ID, and test the student paid boundary again.
5. Check Vercel Runtime Logs for the welcome send from the dedicated Gmail SMTP sender. Use an authorized disposable Google sign-in or a deliberately retried existing welcome in a controlled test, then confirm the inbox. Use the same `CRON_SECRET` for the deployment and authorized scheduler. For the GitHub Actions scheduler, set the repository `CRON_SECRET`, `TAYO_SITE`, and optional outreach enable variable described in the mail guide. Enable the outreach pilot for a verified UID and confirm its Firestore indexes before allowing sends. Validate one welcome, one eligible résumé reminder and one scheduled send to an authorized test inbox. [Mail setup](tayo-web/docs/mail.md)
6. Locate the project's existing FastAPI/Postgres and n8n hosts or provision an approved staging instance. Configure `NEXT_PUBLIC_API_URL`, verify `/healthz`, and exercise a real activated n8n discovery execution through the authenticated FastAPI endpoint. [Legacy operations](docs/OPERATIONS.md) · [n8n specification](docs/N8N_INTEGRATION.md)
7. Before rollout, capture the currently deployed Firestore Rules and verify access to restore them. Keep the previous Vercel deployment and record its environment configuration by variable name and scope. Check whether existing active entitlements lack `accessUntil`. If any do, coordinate an authorized Stripe reconciliation and verify their paid term data before exposing the new application or Rules. Both enforce the expiry independently. Roll out the verified candidate and Rules, then repeat live checks with approval for any actions that change data. Record the deployment commit, live payment readiness and actual delivery evidence. A Vercel rollback and a Firestore Rules restore are separate operations. Verify both and recheck paid access if rolling back.

## Repeatable validation

Run commands in `tayo-web` with Node 24. All external provider fixtures use local endpoints. Use JDK 21 for Firestore emulators.

```sh
npm ci
npm test
npm run build
node --no-experimental-require-module --test scripts/test-studio-gate.mjs
npm run test:mail
npm run test:ai
npx --yes --package=firebase-tools@15.38.0 firebase emulators:exec --only auth,firestore --project demo-tayo-account-test 'node --test --test-concurrency=1 scripts/test-account-rules.mjs scripts/test-cloud-http.mjs'
```

Serve the production build and run `npm run test:browser` with `TAYO_TEST_URL` and `TAYO_CHROMIUM` if necessary. For the backend run the Python regression suite in `autocoldmailer` using isolated storage and mock providers. The original SDE résumé was tested locally from Downloads. Keep that document and provider secrets out of handoff text, screenshots and git.
