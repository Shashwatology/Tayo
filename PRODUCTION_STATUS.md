# Tayo production status

Verified 4 December 2026, India time. The existing Vercel site is live. Full release acceptance is pending. The launch changes are tracked in [PR #20](https://github.com/Shashwatology/Tayo/pull/20).

| Requirement | Evidence | Status |
| --- | --- | --- |
| Hosting and public routes | Vercel served the public entry routes. Live `/studio?tab=agents` redirected to login for a guest. | Baseline reachable |
| Studio authentication | Preview for `e39ce69` redirected guests to sign-in and returned an unavailable response from the jobs API when Firebase was missing. The branch adds Google, GitHub and verified email sign-in options. Production lists all three Firebase providers as enabled. | Preview Firebase setup and hosted provider checks pending |
| Résumé to job and interview | Original SDE PDF and 47 live employer feeds exercised locally. Saved real posting carried through Agent Desk, outreach review and interview prep. | Branch verified |
| Mobile and artifacts | Browser suites covered 320 px and 390 px layouts, exports and recovery. | Branch verified |
| Stripe | Emulator and signed webhook fixtures tested. Vercel price unavailable and Stripe settings absent. | Provider setup and test checkout pending |
| Claude | Local provider fixture proved routes and entitlement gates. Production provider key was absent. | Live provider check pending |
| Welcome mail and scheduled jobs | Local SMTP succeeded. Live inbox search found zero messages from the sender. Cron secret and current outreach route were absent from production. | Production delivery pending |
| Owner/developer | The intended Firebase console identity is a project Owner and has a matching Google Authentication entry. Firebase console permission and Tayo operator permission are assigned separately. | Tayo role assignments and hosted tests pending |
| Firestore Rules | The active production rules check the Plus plan field. The release rules also check payment expiry and the sign-in claims required by Studio. | Reconcile any legacy entitlements and deploy the verified rules during rollout |
| Password policy | Firebase production has email enumeration protection enabled. Its password policy is set to Notify with a six-character minimum. The candidate form requires 15 characters for new passwords. | Enforce the new-password minimum in Firebase before hosting email registration |
| Legacy FastAPI and n8n | Local Python regression tests passed. No deployed host or executed n8n workflow was verified. | Hosting and execution pending |

Release evidence is in [PRODUCTION_AUDIT.md](PRODUCTION_AUDIT.md). Deployment and continuation details are in [HANDOVER.md](HANDOVER.md).
