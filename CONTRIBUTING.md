# Contributing to Tayo

Thank you for helping improve career intelligence. Start with the [roadmap](ROADMAP.md), existing issues and [architecture](tayo-web/docs/architecture.md). Please discuss large changes in an issue before implementing them.

## Local development

Use Node 24.x. From the repository root:

```sh
cd tayo-web
npm ci
npm test
npm run build
npm run dev
```

Open http://localhost:3000. The local candidate workflow does not require provider credentials. For browser tests, install Chromium with `npx playwright install chromium`, run the app, and execute `npm run test:browser` with `TAYO_TEST_URL` pointing at it. See the README for the separate Python backend and cloud fixtures.

## Pull requests

1. Branch from main and keep changes focused.
2. Add regression tests for behavior changes. Use synthetic résumés, mock mail and isolated storage; never use real candidate data or send actual outreach during tests.
3. For UI changes, include before/after evidence, keyboard and reduced-motion checks, and narrow viewport testing.
4. Describe the problem, solution, tests actually run, and known limitations. Do not claim unrun tests passed.
5. Preserve the human approval gate for sending applications or outreach and the consent model for InterviewShield.

Contributions are governed by the [Apache 2.0 license](LICENSE) and [community guidelines](CODE_OF_CONDUCT.md). Report vulnerabilities privately per [SECURITY.md](SECURITY.md).
