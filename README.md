# Tayo — open-source career intelligence

[Open Tayo](https://tayo-topaz.vercel.app) · [Career Studio](https://tayo-topaz.vercel.app/studio) · [InterviewShield](https://tayo-topaz.vercel.app/shield)

Tayo turns a candidate’s résumé into a career map, a shortlist of employer openings and an interview study file. InterviewShield gives hiring teams a consent-based interview room with a preflight check, follow-up prompts and a shared record.

![The Tayo homepage: a student holds out his résumé](tayo-web/docs/design/home-desktop.png)

[The handoff, the scroll story that came before it](docs/design/handoff-review.md) · [Watch its HR desk scene](https://tayo-topaz.vercel.app/handoff/hr-desk.mp4) · [Product and engineering handover (PDF)](docs/delivery/Tayo-handover.pdf) · [Pilot guide and competitor research](docs/delivery/PILOT.md) · [Design concept and prompts](tayo-web/docs/design/README.md)

## Why Tayo

A job search is more than generating a résumé. Tayo connects candidate evidence, employer openings and interview preparation in one workflow. It is built for applicants who want to understand and review their next steps, rather than delegate their identity or submission decisions to a black box.

- **Discover:** compare public employer openings against your skills and target role.
- **Prepare:** organize résumé evidence, draft applications and rehearse interviews.
- **Stay in control:** review outreach and employer forms before sending or submitting.
- **Build with us:** reproduce a bug, improve matching quality or contribute a documented test.

Try the [sample résumé](https://tayo-topaz.vercel.app/sample-resume) before importing personal data. Cloud sign-in and optional provider integrations depend on deployment configuration.

[Contributing](CONTRIBUTING.md) · [Roadmap](ROADMAP.md) · [Report a security issue](SECURITY.md) · [Changes](CHANGELOG.md)

## Architecture at a glance

```mermaid
flowchart LR
  C[Candidate browser] --> S[Next.js Studio]
  S --> M[Resume evidence and matching]
  S --> J[Public employer boards]
  S -. Optional cloud services .-> F[Firebase]
  S -. Optional AI requests .-> A[Server-side AI provider]
  S -. Approved email workflows .-> E[SMTP]
  L[Separate FastAPI research service] --> D[(Database)]
```

See the [web architecture](tayo-web/docs/architecture.md) and [legacy research architecture](docs/ARCHITECTURE.md) for details. InterviewShield is a consent-based pilot, not a certified proctoring system.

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
| `/shield` | Local rehearsal and private shared pilot rooms, consent, preflight, follow-ups, export, and deletion by the host |
| `/login`, `/plans` | Firebase Google sign-in, cloud workspaces, Stripe recurring checkout and billing portal |
| `/dashboard` | Original research-opportunity application, backed by the separate FastAPI service |

## Integrations

- Research reads 47 Greenhouse, Lever and Ashby employer boards, Freelancer projects and We Work Remotely. The daily snapshot records feed availability and deduplicated source URLs. The Chrome MV3 extension fills supported empty contact fields when requested. The applicant reviews the employer form and submits. [Extension](extension/README.md)
- After a first Google sign-in Tayo sends a welcome email over SMTP, one reminder when the studio still has no résumé 30 minutes later, and an Excel sheet of employers whose open roles match the candidate’s target. [Email setup](tayo-web/docs/mail.md) · [How the web app is put together](tayo-web/docs/architecture.md)
- Firestore isolates candidates’ saved records. Stripe manages paid cloud checkpoints. Gmail status suggestions, reviewed mail and private calendar events request the Google scope needed for that action. Owner configuration activates these workflows. [Account and billing setup](tayo-web/docs/accounts-and-billing.md)
- Desktop checker sources compare application names with a short list. The candidate runs the checker and uploads its report, an unsigned file, so the report is a self-reported signal and not proof. The Windows binary is an unsigned pilot build. macOS signing and notarization require Apple tooling. The optional Recall bot documents meeting attendance with media recording off. Coverage and false-positive rates require pilots. [Limits of the desktop check](#limits-of-the-desktop-check) · [Pilot details](docs/delivery/PILOT.md)
- Use **tayo-web** as the Vercel project root. The original FastAPI service needs a separate host, database and signing key. [Legacy architecture](docs/ARCHITECTURE.md) · [V16 documentation](docs/TAYO_V16_README.md)

## Limits of the desktop check

- **The report is self-reported.** The checker runs on the candidate’s own machine and saves a plain JSON file, which the candidate then uploads. Nothing signs that file, and the server cannot tell whether the checker wrote it, so a candidate can write or edit one by hand. A report with no matches is the candidate’s own statement. It is not proof that nothing was running, and it should not be offered to anyone as proof.
- **The checker is not code-signed.** `tayo-web/public/checker/TayoChecker.exe` is an unsigned development build, so Windows cannot show who published it. The macOS app is built from source, and is signed and notarized only when the person building it supplies an Apple identity.
- **No checksum is published yet.** Until one is, a download cannot be checked against anything. To publish one with each release, run `checker/windows/build.ps1`. It rebuilds the file, runs its self-test and prints the file’s SHA-256 last. Commit the rebuilt file, then put that SHA-256 in the release notes and beside the download link on `/shield`, replacing the line there that says none is published. The release notes are the copy that does not sit on the same site as the file.
- **Checking a download.** Work out the SHA-256 of the file you downloaded and compare it with the published value, character for character: `Get-FileHash -Algorithm SHA256 .\TayoChecker.exe` in PowerShell, `certutil -hashfile TayoChecker.exe SHA256` in Command Prompt, or `shasum -a 256 TayoChecker.exe` on macOS and Linux. A match shows the file is the one that was released. It says nothing about the reports made with it.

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
