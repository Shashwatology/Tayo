# Tayo

[Open Tayo](https://tayo-topaz.vercel.app) · [Career Studio](https://tayo-topaz.vercel.app/studio) · [InterviewShield](https://tayo-topaz.vercel.app/shield)

Tayo turns a candidate’s résumé into a career map, a shortlist of employer openings and an interview study file. InterviewShield gives hiring teams a consent-based interview room with a preflight check, follow-up prompts and a shared record.

![The Tayo homepage: a student holds out his résumé](tayo-web/docs/design/home-desktop.png)

[The handoff, the scroll story that came before it](docs/design/handoff-review.md) · [Watch its HR desk scene](https://tayo-topaz.vercel.app/handoff/hr-desk.mp4) · [Product and engineering handover (PDF)](docs/delivery/Tayo-handover.pdf) · [Pilot guide and competitor research](docs/delivery/PILOT.md) · [Design concept and prompts](tayo-web/docs/design/README.md)

## Run locally

Use Node 24 and npm. Start from the repository root.

```sh
cd tayo-web
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). The local candidate workflow works without credentials.

| Route | Working surface |
| --- | --- |
| `/` | Scroll-driven landing story: one résumé from a student's desk, through five agents in the Tayo system, to a hiring manager's screen, with live open roles and a GitHub lookup |
| `/handoff` | The handoff: the earlier scroll story with a standing student, paper intake and human review. `/handoff/index.html` redirects here |
| `/sample-resume` | Inspectable, printable A4 candidate sample with runnable project evidence |
| `/studio?tab=agents` | Outreach, live job research, résumé PDF design, Google Calendar and GitHub evidence. See the [agent and motion handoff](docs/design/handoff-review.md). |
| `/studio` | Résumé import, skill map, STAR evidence, employer job discovery, tailored application, tracker, interview practice, study file and INR offers |
| `/shield` | Local rehearsal and private shared pilot rooms, consent, preflight, follow-ups, export and deletion |
| `/login`, `/plans` | Firebase Google sign-in, cloud workspaces, Stripe recurring checkout and billing portal |
| `/dashboard` | Original research-opportunity application, backed by the separate FastAPI service |

## Integrations

- Research reads 47 Greenhouse, Lever and Ashby employer boards, Freelancer projects and We Work Remotely. The daily snapshot records feed availability and deduplicated source URLs. The Chrome MV3 extension fills supported empty contact fields when requested. The applicant reviews the employer form and submits. [Extension](extension/README.md)
- After a first Google sign-in Tayo sends a welcome email over SMTP, one reminder when the studio still has no résumé 30 minutes later, and an Excel sheet of employers whose open roles match the candidate’s target. [Email setup](tayo-web/docs/mail.md) · [How the web app is put together](tayo-web/docs/architecture.md)
- Firestore isolates candidates’ saved records. Stripe manages paid cloud checkpoints. Gmail status suggestions, reviewed mail and private calendar events request the Google scope needed for that action. Owner configuration activates these workflows. [Account and billing setup](tayo-web/docs/accounts-and-billing.md)
- Desktop checker sources compare application names with a short list. The Windows binary is an unsigned pilot build. macOS signing and notarization require Apple tooling. The optional Recall bot documents meeting attendance with media recording off. Coverage and false-positive rates require pilots. [Pilot details](docs/delivery/PILOT.md)
- Use **tayo-web** as the Vercel project root. The original FastAPI service needs a separate host, database and signing key. [Legacy architecture](docs/ARCHITECTURE.md) · [V16 documentation](docs/TAYO_V16_README.md)

## Test and build

```sh
cd tayo-web
npm test
npm run build
npm run start
```

For browser journeys, install Chromium with `npx playwright install chromium` or set `TAYO_CHROMIUM` to an existing executable. Set `TAYO_TEST_URL` to the running app origin and run `npm run test:browser`. Cloud integration tests use Firebase emulators and signed Stripe fixtures. [Cloud test commands](tayo-web/docs/accounts-and-billing.md)

For the Python regression suite, install `autocoldmailer/requirements.txt` in a virtual environment and run `python -m pytest -q tests` from `autocoldmailer` with isolated test storage and mock providers. Production requires a unique `SECRET_KEY`.

[Apache 2.0 license](LICENSE) · [Design and asset credits](tayo-web/docs/design/README.md)
