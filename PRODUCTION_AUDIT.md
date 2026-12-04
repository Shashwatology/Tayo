# Tayo production audit

Audit started 4 December 2026, India time. The baseline checkout was `4fbe07f` on `fix/tayo-release-readiness`. Live Vercel was running `e41d229` from `main`. PR #20 was open as a draft. The two environments are reported separately.

## Baseline

- Next.js Studio and InterviewShield run on Vercel at `tayo-topaz.vercel.app`. Firebase Auth and Firestore belong to `tayo-4a56c`. The Firebase database is in Mumbai.
- The live homepage, login, plans, dashboard, opportunities, outreach and Shield returned 200. An unauthenticated Studio request redirected to login and preserved the requested tab. The homepage still used an “Open studio” CTA.
- The Production and Shared environment listings contained Firebase and SMTP settings. There were no visible Anthropic, Stripe, legacy API or cron credentials. The live price endpoint confirmed billing was unavailable. The scheduled outreach endpoint returned 404 on the live revision.
- Existing tests passed for 166 web units and 149 Python units and integrations. The web production build passed. Python tests used isolated storage and mock providers.
- Legacy FastAPI and n8n are specified as separate services in Docker Compose. No verified public host or active n8n workflow was found in the checked configuration. Next.js Studio uses its own API routes and Firestore.

Track individual issues in [BUG_TRACKER.md](BUG_TRACKER.md).

## Changes tested on the release branch

- Hosted Production requires an authenticated Studio session even during Firebase misconfiguration. The Studio page verifies the session, protected job and sheet APIs verify the Firebase token, and the login screen explains service unavailability. Local development without credentials can still open a guest workspace.
- Research starts with ranked results across supported employers when a résumé is present. Company, title and location filters are available for narrowing. Opening details show matching evidence and eligibility considerations. Applicants review the employer form and submit it themselves.
- Plans displays the verified current INR monthly price when checkout is configured. The API verifies webhook configuration before opening checkout. Stripe reconciliation records the term end, and both the Claude backend and Firestore Rules check it before granting paid access.
- Owner and developer diagnostics are restricted to exact Firebase user IDs. The current diagnostics surface displays configuration status. User and subscription management are separate unfinished work.
- The production npm audit reported zero known dependency vulnerabilities after a targeted `websocket-driver` upgrade. Cloud Rules and the paid Claude boundary are exercised by the release workflow.

## Workflow results

| Workflow | Environment | Result |
| --- | --- | --- |
| Guest Studio link and returning to the requested tab | Live Chrome and local production build | Live redirected to sign-in. Branch tests also preserve the destination, reject invalid sessions and close access if Firebase settings are missing. |
| Google session, refresh, logout and revoked session | Local production build with Auth fixtures | Passed. Only a recent Google sign-in creates a session, refresh keeps a valid session and logout clears it. |
| Résumé import and validation | Local Chrome, original SDE résumé | PDF text extracted. Wrong file type and oversized uploads were rejected. |
| Career map and employer workbook | Local Chrome, live employer boards | All 47 boards responded. The workbook used 9,582 open roles at test time. |
| Résumé-ranked discovery and job detail | Local Chrome, live employer boards | Ranked cross-employer results showed source links and matching reasons. Saved a real opening and retained its description. Counts vary with feed updates. |
| Saved role to Agent Desk, outreach review and interview guide | Local Chrome, original SDE résumé and a live posting | The same job carried through the workflow. Draft and interview guide were above the employer submission boundary. |
| Application tracking, exports, restore and contact autofill | Local browser suite | Passed with synthetic résumé fixtures, including PDF and video exports and mobile layout. |
| Claude draft, tailoring, prep, limits and cancellation | Production bundle, local Anthropic stand-in | Passed, including rejection of unsupported tailoring evidence, refusals, quotas and upstream error handling. Live Anthropic call pending. |
| Free, expired, current Plus and developer access | Firebase emulators and local Anthropic stand-in | Free and expired student requests stopped before the provider. Current Plus and assigned developer reached the stand-in. |
| Stripe webhook and workspace isolation | Firebase emulators and signed Stripe fixtures | Invalid signatures and stale, repeated or failed events covered. Private workspaces and paid checkpoint rules passed. Hosted checkout and billing portal require Stripe configuration. |
| Welcome, reminder and workbook mail | Production bundle, local SMTP | Passed without exposing mail data to a remote provider. The authorized live Gmail inbox showed no matching sender message. |
| Approved outreach schedule, cancel and duplicate processing | Firebase emulators and local SMTP | Approved due message delivered once. Another account could not read or cancel the draft. Live scheduler pending. |
| Hiring pilot consent, preflight, interview, export and erasure | Local browser and Firebase emulators | Passed at desktop and 390 px and through authenticated HTTP. Live pilot activation is separate. |
| Homepage and product journey | Local production browser suite | Homepage and Agent Desk checked at desktop and mobile widths, including 320 px. |

The audit used the original résumé on the local machine and public employer boards. The real PDF and extracted text stayed out of git and provider test payloads. No real payment, application or recruiting message was submitted during the audit.

## Service boundaries

| Service | Where it runs | Evidence and current relationship |
| --- | --- | --- |
| Career Studio and InterviewShield | Vercel, project root `tayo-web` | Next.js routes provide jobs, billing, Claude, mail and Shield endpoints. |
| Candidate identity and cloud data | Firebase Auth and Firestore, project `tayo-4a56c` | Production Firebase is configured. Authentication and database isolation were tested separately. |
| Subscription provider | Stripe | Code and signed fixtures pass. Production price and credentials were absent from the checked project. |
| Claude | Anthropic via protected Next.js routes | Server starts requests after validation, paid access and quota checks. Production key was absent from the checked project. |
| Welcome and scheduled mail | Gmail SMTP, Firestore, protected Next.js cron routes | SMTP settings are present. Inbox delivery and scheduled invocation both need production evidence. |
| Research-opportunity dashboard | Separate FastAPI service with Postgres in hosted setup | The local Python suite passed with isolated SQLite and mock providers. No live FastAPI origin found. |
| Legacy discovery orchestration | n8n service in the legacy Compose stack | The repository includes an integration specification. No running host, published workflow export or execution was available to verify. |

Job research covers the supported feeds. A listing match compares résumé evidence and posting information. Eligibility and hiring decisions remain with the employer.
