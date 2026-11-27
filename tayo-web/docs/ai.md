# Claude in Studio

Studio works without a language model: coverage, excerpts, letters and the interview guide are built in the browser from fixed rules. Claude is an optional second writer for three things. The built-in output stays on screen as the default and as the fallback.

## What calls Claude

| Where in Studio | Action | Route | Reply |
| --- | --- | --- | --- |
| Application tracker → Letters & outreach | Write with Claude (cover letter, referral request, recruiter follow-up) | POST `/api/studio/ai/draft` | Streamed text |
| Agent desk → Outreach | Write referral with Claude | POST `/api/studio/ai/draft` | Streamed text |
| Agent desk → Résumé Design | Tailor with Claude | POST `/api/studio/ai/tailor` | JSON: summary, bullets with source lines, gaps |
| Interview prep | Write guide with Claude | POST `/api/studio/ai/prep` | Streamed text |

A call happens only when the person presses one of these buttons. Nothing runs on page load, and no draft is sent to anyone: Claude's text appears on the page, labelled as Claude's, where the person can edit it before using it.

The routes need a signed-in account (Firebase ID token, the same check as billing). `src/lib/ai/claude.ts` is the only module that reads the key and creates the client. It is marked `server-only`, so the key cannot reach the browser bundle.

## Model and request

- Model `claude-opus-5-5` through the official `@anthropic-ai/sdk`, with adaptive thinking, effort `medium` and at most 16,000 output tokens per call. All of this is set in one place, `requestDefaults` and `buildRequest` in `src/lib/ai/tasks.ts`.
- Server-side fallback is on (`fallbacks: "default"`, beta header `server-side-fallback-2026-07-01`). If the model's safety classifiers decline a request, Anthropic retries it on the fallback model it recommends. A fallback model, not Opus 5.5, may therefore write a reply. To turn this off, remove `betas` and `fallbacks` from `requestDefaults`.
- The system prompt is identical for every request and is marked for prompt caching, followed by the résumé (also marked), then the job, then the task. A cached prefix lasts five minutes from its last use.
- Each route sets `maxDuration = 60` seconds. Raise it in the three `route.ts` files if the hosting plan allows more and long résumés time out.
- A failed call is not retried automatically. The page shows the failure and the person can press the button again.

## What is sent

| Action | Sent to Anthropic | Not sent |
| --- | --- | --- |
| Letters | Name, résumé text, the role's title, company, location and job description, and which letter was asked for | Recruiter email, earlier drafts |
| Résumé tailoring | Résumé text and the same role details | Name, contact line, education and skills fields |
| Interview guide | Résumé text and the same role details | Research notes, interviewer name, STAR stories |

The browser posts this to Tayo's server, which forwards it to Anthropic. The routes do not save it. They log the task, model, stop reason and token counts for each call, and the status and Anthropic request id for a failed one, never résumé, job or draft text. Anthropic handles the data under the terms of the account that owns the key.

Inputs are capped and refused, not truncated, when too long: résumé 60,000 characters, job description 10,000, other fields 500, request body 256 KB.

## Grounding

The system prompt tells Claude to use only facts in the résumé, never to invent employers, titles, dates, numbers or skills, to name a missing requirement as a gap, to write plainly, and never to promise an interview or an offer.

Résumé tailoring adds a check in code. Claude must return, for every bullet, the résumé lines it used. The server keeps a bullet only if at least one of those lines is found in the résumé text (ignoring case, spacing and typographic quotes and dashes) and reports how many bullets it dropped. This proves the quoted line is real. It does not prove the bullet says the same thing, and the page says so.

## Switching it on

1. Create an API key in the Anthropic Console and set a spend limit on its workspace. Tayo has no per-account quota yet, so every signed-in person can make calls.
2. Local: add `ANTHROPIC_API_KEY=...` to `tayo-web/.env.local` and restart `npm run dev`.
3. Production: add `ANTHROPIC_API_KEY` to the Vercel project's environment variables (Production, and Preview if wanted) and redeploy. It is read at request time and never needs the `NEXT_PUBLIC_` prefix.
4. Sign-in must already be fully set up: the public Firebase values at build time and the Admin credentials on the server (see [Studio sign-in](accounts-and-billing.md#studio-sign-in)). The routes reject signed-out requests, and Studio keeps the buttons off until then. A deployment set up this way also opens Studio only after Google sign-in.
5. Sign in, press Write with Claude on a saved role, and read the server log. Each call prints `Claude request finished` with its token counts. A second call within five minutes should show `cacheRead` above zero; if it stays at zero, the prompt prefix is changing between calls.

## Without a key, signed out, or when a call fails

- No key: the routes answer `501` with `{"error": "Claude is not switched on for this site yet.", "code": "claude_not_configured"}`.
- Signed out: `401`. Where sign-in is set up, Studio opens only after Google sign-in, so the person at the buttons is signed in. Where it is not set up, or only partly, Studio opens without an account and the buttons are disabled with a line saying so.
- Anthropic rate limit `429`; bad key, billing or model access `503`; network `502` or `504`; overload `503`. Once a reply has started streaming, a failure arrives inside the stream instead.
- A refusal, or a stream that ends early, discards the partial text.

In every case the page shows one short message and keeps the built-in draft. CI has no key, so `npm test` and the browser tests exercise only this path.

## Tests

No test calls the Anthropic API.

- `npm test` runs `tests/ai.test.mjs`: input validation and caps, prompt assembly, the tailor result check, error mapping, the stream format and the no-key answer.
- `tests/studio.e2e.mjs` checks that, where sign-in is not set up and there is no key, the Claude buttons are off and say why, the routes answer `501` and the built-in flow is unchanged.
- After `npm run build`, `node --test scripts/test-ai-http.mjs` starts the production bundle and drives the three routes against a local stand-in for the Anthropic API: sign-in checks, streaming, the request Claude receives, refusals, cut-offs, upstream failures, cancellation and log contents. It needs no key and no emulator.
