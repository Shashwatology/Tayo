# Tayo production status

Verified 4 December 2026, India time. The existing Vercel site is live. Full release acceptance is pending. The launch changes are tracked in [PR #20](https://github.com/Shashwatology/Tayo/pull/20).

| Requirement | Evidence | Status |
| --- | --- | --- |
| Hosting and public routes | Vercel served the public entry routes. Live `/studio?tab=agents` redirected to login for a guest. | Baseline reachable |
| Studio authentication | Vercel Preview for `478a378` built successfully. Browser checks found Google sign-in disabled and the unsigned jobs API available because Preview was allowed to use the local guest fallback. The release branch now requires sign-in in both hosted environments. | Preview Firebase setup and hosted retest pending |
| Résumé to job and interview | Original SDE PDF and 47 live employer feeds exercised locally. Saved real posting carried through Agent Desk, outreach review and interview prep. | Branch verified |
| Mobile and artifacts | Browser suites covered 320 px and 390 px layouts, exports and recovery. | Branch verified |
| Stripe | Emulator and signed webhook fixtures tested. Vercel price unavailable and Stripe settings absent. | Provider setup and test checkout pending |
| Claude | Local provider fixture proved routes and entitlement gates. Production provider key was absent. | Live provider check pending |
| Welcome mail and scheduled jobs | Local SMTP succeeded. Live inbox search found zero messages from the sender. Cron secret and current outreach route were absent from production. | Production delivery pending |
| Owner/developer | Local role enforcement passed. The active Firebase console identity could not read the project's users. | Verify the existing UID and grant before activation |
| Legacy FastAPI and n8n | Local Python regression tests passed. No deployed host or executed n8n workflow was verified. | Hosting and execution pending |

Release evidence is in [PRODUCTION_AUDIT.md](PRODUCTION_AUDIT.md). Deployment and continuation details are in [HANDOVER.md](HANDOVER.md).
