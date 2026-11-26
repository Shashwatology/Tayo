# Tayo pilot handover

## Start a five-minute demonstration

1. Open the homepage, play the 16-second film and choose **Start your workspace**. In **Career map**, import a text-based résumé PDF or paste a few genuine achievements.
2. Choose a target role. In **Job discovery**, pick a board or add an employer posting. Save the opening. Use the tracker to see skill matches, gaps and the profile lines used for the application.
3. Export the CV, cover letter or calendar file. Open the role’s interview guide, rehearse a question and compare fixed pay, variable pay and equity for two offers.
4. Open **InterviewShield** and rehearse on this device. Enter a role, choose browser mode, accept the candidate notice, start the interview, log a follow-up, close and download the record. Delete the session to demonstrate withdrawal.
5. For a shared pilot, enable Firebase and use a host account with a verified `shieldHost: true` Firebase custom claim. A trusted operator grants it with the Admin SDK, preserving existing claims. The candidate opens the private invitation. Host actions and candidate actions have separate permissions. The candidate’s meeting link appears when the interviewer starts the room.

## Deployment

Use the existing `Shashwatology/Tayo` repository and select **tayo-web** as the Vercel Root Directory, Next.js preset and Node 24. From an account-linked checkout, `cd tayo-web`, `npx vercel link` and `npx vercel deploy --prod` also work. Run `npm ci` and `npm run build` locally before shipping. The separate FastAPI service needs its own host, database and unique signing key. Set its public HTTPS address in `NEXT_PUBLIC_API_URL` and its allowed web origin in `TAYO_CORS_ORIGINS`.

The local studio and single-device rehearsal work without an account. Each cloud integration activates through the matching configuration in `tayo-web/.env.example`. Use the walkthrough in [accounts and billing](../../tayo-web/docs/accounts-and-billing.md) for scopes, domain registration, the payment webhook, portal and account tests. With your intended Firebase project selected, deploy the supplied Firestore rules and indexes/TTL configuration. If sharing a database with another application, merge configurations first.

For a media-free meeting observer, configure the Recall API key, region and webhook signing secret. Register the HTTPS endpoint `/api/shield/observer-events` in the Recall webhook dashboard. The host supplies a Zoom, Google Meet or Microsoft Teams link, obtains consent, starts the shared room and presses **Invite meeting observer**. The bot has audio/video recording switched off. Its signed lifecycle events add join and leave timestamps. Test admission, timing, deletion and disconnect with both participants in a dedicated pilot call. Each callback authenticates its payload and is bound to the original room and attempt. [Recall recording control](https://docs.recall.ai/docs/recording-control) · [Lifecycle events](https://docs.recall.ai/docs/bot-status-change-events)

## What the check establishes

Windows and macOS source compares the names of running applications with five configured labels every ten seconds after the candidate consents. The checker exports a local JSON containing the time, platform and matching labels. Candidates can separately opt into OS observations. Windows counts reported capture-restricted windows among queryable visible top-level windows and checks for recognized virtual input drivers. macOS checks virtual audio inputs and leaves the window count unknown. A virtual device being available does not show that it was used. These observations never block admission. The report excludes window titles and unrelated device or application names. Windows build and fixture instructions are in `checker/windows/build.ps1`. macOS requires a Mac with the Swift toolchain, `sh checker/macos/build.sh`, then signing and notarization for distribution. The supplied Windows executable is an unsigned development build. A candidate can stop the check at any time.

A fresh, candidate-supplied desktop report with listed matches holds the Tayo interview start until the candidate resolves the match. A clean report is valid for five minutes. The exported JSON is editable, and the candidate may already know the external meeting link. Treat the room gate as a workflow control. Browser mode records consent and selected questions only. Host and candidate see the same timeline. Tayo assigns no behavioral cheating score. Contracted pilots still need signing, tamper-resistant signal transport, OS-level window/audio coverage and measured false positives against legitimate tools including accessibility software.

Both room participants can erase the shared room. The server stops serving it at seven days. Deploy the Firestore TTL indexes to enable asynchronous physical removal. Retention for copies downloaded by participants and logs maintained by providers must be agreed with the employer. Confirm the data region, subprocessor terms, notice, erasure procedure and accommodations with the pilot buyer and counsel. [Firestore TTL](https://firebase.google.com/docs/firestore/ttl) · [MeitY commencement notification](https://www.meity.gov.in/static/uploads/2025/11/c56ceae6c383460ca69577428d36828b.pdf)

## Scope against the product brief

| Area | Implemented in this release | Remaining validation or delivery |
| --- | --- | --- |
| Discovery and profile | Published ATS feeds, manual import, keyword coverage, uploaded text PDF, STAR bank, career map | Partner access to named Indian job portals, OCR and scam/ghost classification |
| CV and application | Source-line-based CV, cover letter, gaps, browser extension for supported empty contact fields | Employer-specific custom questions, portal-by-portal UAT, broader field coverage and authorized submission partnerships |
| Outreach and tracking | Candidate-reviewed drafts, Gmail send and suggested status updates, stages, local calendar file and owned-calendar event | Background reply ingestion, recruiter/alumni directory agreements, accepted multi-party scheduling |
| Interview and learning | Employer/role-specific study guide, DSA preparation, STAR practice, local voice recording, study plan | Verified interviewer dossiers from licensed or official sources, validated mock scoring |
| Offer tools | INR cash/equity comparison, negotiation preparation, notice-buyout estimate from entered terms, resignation draft, BGV and portfolio checklist | Licensed market salary data, employer-confirmed benefits and statutory or contract advice |
| Hiring teams | Consent, preflight, candidate-readable report, human follow-ups, shared role-separated pilot sessions, Recall lifecycle connector | Signed distribution, measured native signals, meeting-provider acceptance, enterprise ATS integrations |
| Subscription and institutions | Free local tools, Firebase accounts, Plus subscription checkout and portal, server-side entitlements | Payment-provider activation, B2B contracts, university seat provisioning and placement reporting |

## Investment thesis and validation

A placement lead can use a candidate’s source-backed account of a project to tailor an application and coach an interview. A hiring lead can use the same style of evidence and follow-up questions in a consented interview. The product hypothesis is that keeping that context lowers preparation time and makes hiring decisions easier to explain. The two buyers have separate records. A college or employer receives a candidate’s material through intentional sharing.

Lead with Indian hiring teams that conduct repeated technical interviews. Test a per-interview proposal of INR 300–800 or a monthly commitment of INR 25,000–200,000 plus applicable tax. The candidate Plus launch hypothesis is INR 499/month. At 300 interviews per month and INR 500 per interview, one contracted customer would bill INR 150,000 before tax, discounts, provider costs and support. Measure actual meeting minutes, storage, review labour and gross margin per completed interview before quoting a contract. Campus seat pricing remains open.

Interview 15 hiring leads. Ask who owns the budget, what happens after a false signal, whether candidates will install a checker, and what each team currently pays for interview tooling. Recruit three to five design partners and one or two placement offices. Match pilot sessions to independently labelled cases and publish confusion counts by OS and accommodation. The brief proposes ≥90% detection and <2% false positives across five named tools, >85% install completion and two paid conversions. These are targets. Use a sufficiently large held-out clean cohort to estimate a low false-positive rate, disclose uncertainty, and collect candidate challenges before expansion.

## Market research · 26 November 2026

| Category | What vendors publicly offer | Consequence for Tayo |
| --- | --- | --- |
| CV and workflow | Teal and Huntr offer tracking and résumé tools. Jobscan emphasizes ATS matching, Kickresume document creation, and Careerflow a job-search suite. [Teal](https://www.tealhq.com/tools/job-tracker) · [Huntr](https://huntr.co/) · [Jobscan](https://www.jobscan.co/) · [Kickresume](https://www.kickresume.com/en/) · [Careerflow](https://www.careerflow.ai/) | Interview candidates on how often they reuse a particular source achievement and which CV led to a callback. |
| Application assistants | Simplify has free matching, autofill and tracking plus supported Autopilot submissions. LazyApply markets automated applications. [Simplify](https://simplify.jobs/faq) · [LazyApply](https://lazyapply.com/) | Application volume alone gives a weak sales pitch. Measure completed form quality on actual employer flows. |
| Live interview assistants | ParakeetAI, Cluely, Interview Coder, Final Round AI and LockedIn AI market real-time assistance. These are vendor descriptions. [ParakeetAI](https://www.parakeet-ai.com/) · [Cluely](https://cluely.com/) · [Interview Coder](https://www.interviewcoder.co/) · [Final Round AI](https://www.finalroundai.com/) · [LockedIn AI](https://www.lockedinai.com/) | Test actual installed, versioned builds with a labelled control population before claiming coverage. |
| Interview integrity | Truely markets secure remote interviewing. Talview offers interview verification, HackerRank live coding interviews, and Mercer Mettl assessments and proctoring. [Truely](https://www.betruely.com/) · [Talview](https://www.talview.com/en/) · [HackerRank](https://www.hackerrank.com/products/interview/) · [Mercer Mettl](https://mettl.com/) | Indian hiring and live interview integrity already have competition. Validate whether a small candidate-visible record inside existing meeting workflows wins procurement. Public evidence reviewed here does not establish Truely’s India pricing or local contracts. |

Greenhouse and Lever distinguish public posting reads from employer-authenticated application submissions. The release links to the employer’s form and assists the applicant with reviewable fields. [Greenhouse Job Board API](https://docs.greenhouse.io/job-board.html) · [Lever postings](https://github.com/lever/postings-api)

Design references included editorial scroll motion and spatial product presentation in the 21st.dev catalog. Tayo’s artwork was generated before implementation, and the team coded its interface and motion. [Spatial Product Showcase](https://21st.dev/@daiwiikharihar/components/spatial-product-showcase) · [GSAP ScrollTrigger](https://gsap.com/docs/v3/Plugins/ScrollTrigger/)
