# Tayo release bug tracker

| ID | Priority | Finding and reproduction | State at handover |
| --- | --- | --- | --- |
| TAYO-01 | P0 | Build without complete Firebase config and open `/studio`. Production code can fall back to a guest workspace. See `tayo-web/src/app/studio/page.tsx` and `tayo-web/src/proxy.ts`. | Fixed and tested on branch. Deploy and repeat signed-out check. |
| TAYO-02 | P1 | The homepage advertises “Open studio” to signed-out visitors. The click lands on login. Unauthenticated `GET /api/studio/jobs?board=stripe` returned 200 on production. | Branch CTA is account-aware. Protected job reads, ranked search and sheets reject anonymous requests in the HTTP test. |
| TAYO-03 | P1 | Live `/api/billing/price` returns `configured:false`. Plans displays an estimated numerical price. Checkout and paid access needed a configuration and expiry check. | UI and guards fixed. Stripe test checkout and live activation pending. |
| TAYO-04 | P1 | Production and shared Vercel variables do not show an Anthropic key. Claude fixtures cannot establish real provider success. | Provider blocked |
| TAYO-05 | P1 | Existing Compose defines n8n, but a running host, activated workflow and execution logs were not found. Live legacy API origin was also absent. | Host and activation blocked |
| TAYO-06 | P1 | PR #20 contains improvements absent from production, including scheduled outreach and the revised Agent Desk. | Live queue endpoint returned 404 |
| TAYO-07 | P1 | SMTP settings exist in Production. A search of the intended Gmail inbox, including spam and trash, returned no messages from the dedicated sender. The Production cron secret is absent. | SMTP flow passed locally. Inspect production send logs and verify recipient delivery. |
| TAYO-08 | P1 | Privileged owner and developer assignments are absent from Production. | Exact-UID controls and read-only operator diagnostics passed locally. Verify the Firebase login identifier, assign the role and complete management features. |
| TAYO-09 | P1 | A loaded résumé could still default Research to one employer and an overly narrow title. | Fixed. The original SDE résumé produced a cross-employer ranked list and supported selecting a real posting. |
| TAYO-10 | P1 | `npm audit --omit=dev` found a high vulnerability through `faye-websocket` → `websocket-driver`. | Targeted override. Production dependency audit reports zero vulnerabilities. |
