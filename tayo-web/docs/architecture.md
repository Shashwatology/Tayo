# How Tayo web is put together

This page covers the Next.js app in `tayo-web`: sign-in, the studio, email, the company sheet and Claude. The older FastAPI research service is described in [../../docs/ARCHITECTURE.md](../../docs/ARCHITECTURE.md).

## The parts

```mermaid
flowchart LR
  subgraph B["Candidate's browser"]
    direction TB
    Home["Homepage story"]
    Login["Sign-in page<br/>Firebase Auth SDK, Google pop-up"]
    Studio["Studio<br/>résumé is read here (pdf.js)<br/>workspace kept in localStorage"]
  end

  subgraph V["Vercel · Next.js 16 server"]
    direction TB
    Proxy["proxy.ts<br/>no session cookie → /login"]
    Session["POST /api/auth/session<br/>verify token · set cookie"]
    Resume["POST /api/account/resume<br/>'this account has a résumé'"]
    Sheet["POST /api/studio/sheet<br/>match openings · build .xlsx"]
    Jobs["/api/studio/jobs · /api/studio/search<br/>one board or all 47, closest first"]
    AI["POST /api/studio/ai/*<br/>draft · tailor · prep"]
    Cron["GET /api/cron/resume-reminders<br/>needs CRON_SECRET"]
    Mail["lib/mail<br/>letters · once-only rules · SMTP"]
  end

  subgraph F["Google Firebase"]
    direction TB
    Auth["Authentication<br/>Google provider"]
    Store[("Firestore<br/>accounts/{uid} · aiUsage/{uid} · server only<br/>users/{uid}/workspace · owner only")]
  end

  SMTP["SMTP server<br/>Gmail, port 465, TLS"]
  Inbox(["Candidate's inbox"])
  Boards["Employer job boards<br/>Greenhouse · Lever · Ashby<br/>47 public boards"]
  Claude["Anthropic API<br/>Claude Opus 5.5"]
  GHA["GitHub Actions<br/>every 10 minutes"]
  VC["Vercel Cron<br/>daily backstop"]

  Login -- "Google sign-in" --> Auth
  Login -- "ID token" --> Session
  Studio -- "page request" --> Proxy
  Studio -- "ID token, no body" --> Resume
  Studio -- "name · target · names of skills and fields" --> Sheet
  Studio -- "résumé + one job,<br/>only when a Claude button is pressed" --> AI
  Studio --> Jobs
  Studio -. "cloud copy, if the person saves one" .-> Store

  Session -- "verify · session cookie" --> Auth
  Session -- "after the response" --> Mail
  Resume --> Mail
  Sheet --> Mail
  Cron --> Mail
  Mail <--> Store
  Mail -- "SMTP + login" --> SMTP --> Inbox
  Sheet --> Boards
  Jobs --> Boards
  AI -- "count the request first,<br/>daily limit per account" --> Store
  AI --> Claude
  GHA -- "Bearer secret" --> Cron
  VC -- "Bearer secret" --> Cron
```

What each part is responsible for:

| Part | Role | Key files |
| --- | --- | --- |
| Browser | Reads the résumé, keeps the workspace, runs Google sign-in | `src/components/studio/*`, `src/lib/studio/files.ts`, `src/lib/account/client.ts` |
| Gate | Keeps `/studio` closed until there is a verified session | `src/proxy.ts`, `src/lib/account/gate.ts`, `src/lib/account/session.ts` |
| Mail | The three letters, the rules that keep each to one, and the SMTP sender | `src/lib/mail/*`, [mail.md](mail.md) |
| Matching | Compares a résumé with a posting in the browser: skills, evidence, career paths, interview practice | `src/lib/studio/skills.ts`, `resume.ts`, `matching.ts`, `tracks.ts`, [matching.md](matching.md) |
| Research | Reads the employer boards and puts the openings closest to the target role and the résumé's skills first, one board or all 47 | `src/lib/studio/boards.ts`, `fit.ts`, `research.ts`, `src/app/api/studio/jobs/route.ts`, `src/app/api/studio/search/route.ts` |
| Company sheet | Scores the same openings and writes the Excel file | `src/lib/studio/sheet.ts`, `src/app/api/studio/sheet/route.ts` |
| Evidence check | Asks GitHub whether an account has commits in a public repository and saves what GitHub shows | `src/lib/studio/github.ts`, `src/components/studio/GitHubEvidence.tsx` |
| Claude | Optional second writer for letters, résumé bullets and the interview guide, with a daily limit of requests per account | `src/lib/ai/*`, [ai.md](ai.md) |
| Firebase | Who the person is (Authentication), what has been sent to them and how many Claude requests they started today (Firestore) | [accounts-and-billing.md](accounts-and-billing.md) |
| Schedulers | Ask the site, with a shared secret, to send reminders that are due | `.github/workflows/resume-reminders.yml`, `vercel.json` |

## Where the résumé goes

The résumé text is read in the browser and stays there. It leaves the device in two cases only, both started by the person: pressing a Claude button (the text goes through Tayo's server to Anthropic and is not stored), and saving a cloud copy (the workspace is written to the person's own Firestore document). The company sheet, Research and the emails never receive the résumé text. The sheet route gets the name, the target role and the names of the skills and fields found in it, such as React or Software engineering. The Research routes get the target role, those names and what is typed in the title and location boxes. The evidence check asks GitHub from the browser, with the repository and the GitHub username the person typed.

## Sign-in, welcome and reminder

```mermaid
sequenceDiagram
  autonumber
  actor P as Candidate
  participant B as Browser
  participant G as Firebase Auth
  participant S as Tayo server
  participant D as Firestore
  participant M as SMTP server
  participant C as Scheduler

  P->>B: Open /studio
  B->>S: GET /studio (no cookie)
  S-->>B: Redirect to /login
  P->>B: Continue with Google
  B->>G: Google pop-up
  G-->>B: ID token
  B->>S: POST /api/auth/session (ID token)
  S->>G: Verify token, create session cookie
  S-->>B: 200 + __session cookie
  B->>S: GET /studio (cookie)
  S-->>B: Studio
  Note over S,D: After the response has gone out
  S->>D: Create accounts/{uid} in a transaction (remindAt = now + 30 min)
  S->>M: Welcome letter (first sign-in only)
  M-->>P: "Welcome to Tayo"
  S->>D: welcomeAt

  loop Every 10 minutes
    C->>S: GET /api/cron/resume-reminders (Bearer secret)
    S->>D: Accounts with remindAt in the past
    alt no résumé yet
      S->>D: Claim (push remindAt 10 min ahead)
      S->>M: Reminder letter
      M-->>P: "Your studio is waiting for a résumé"
      S->>D: remindedAt, remove remindAt
    else résumé already added
      S->>D: Remove remindAt
    end
  end
```

## Résumé to company sheet

```mermaid
sequenceDiagram
  autonumber
  actor P as Candidate
  participant B as Browser
  participant S as Tayo server
  participant J as Employer job boards
  participant D as Firestore
  participant M as SMTP server

  P->>B: Choose résumé, press Build career map
  Note over B: pdf.js reads the file here.<br/>Skills and paths are found here.
  B->>S: POST /api/account/resume (ID token, no body)
  S->>D: resumeAt, remove remindAt
  B->>S: POST /api/studio/sheet (name, target, names of skills and fields)
  par 47 boards at once, 8 s each, 20 s in all
    S->>J: Public openings
    J-->>S: Titles, locations, links
  end
  Note over S: Score each opening against the target and skills.<br/>Write Summary, Companies, Matching roles (.xlsx).
  S->>D: Sheet allowance (one a minute, twelve a day)
  S->>M: Sheet letter with the .xlsx attached
  M-->>P: "Your company sheet"
  S-->>B: File + numbers + delivery state
  B-->>P: Numbers on the page, Download button
```

## Deployment

```mermaid
flowchart LR
  Dev["Branch + pull request"] --> CI["GitHub Actions: release checks<br/>unit tests · build · sign-in gate test ·<br/>mail test over SMTP · browser journeys"]
  CI --> Main["Merge to main"]
  Main --> Vercel["Vercel builds tayo-web<br/>and serves production"]
  Env["Vercel environment variables<br/>Firebase · SMTP · CRON_SECRET · ANTHROPIC_API_KEY"] --> Vercel
```

The four `NEXT_PUBLIC_FIREBASE_*` values are compiled into the browser bundle, so they must be present when Vercel builds. Everything else is read when a request runs. With a group of settings missing, that feature is off and says so, and the rest works: no Firebase means an open studio, no SMTP means no email, no Anthropic key means the built-in drafts only.
