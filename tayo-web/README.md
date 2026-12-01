# Tayo web

With Node 24, run `npm ci` and `npm run dev` from this directory. Open [localhost:3000](http://localhost:3000). Use `npm test` for the model tests and `npm run build` for production.

Configure provider variables from [.env.example](.env.example) in the deployment environment. Public Firebase identifiers are included during the build. Firebase Admin, Stripe, Recall and Anthropic secrets stay on the server.

Without Firebase configuration `/studio` opens directly. Once the public Firebase identifiers and the Admin credentials are both set, it opens only after Google sign-in. After `npm run build`, `npm run test:gate` checks that rule. See [Studio sign-in](docs/accounts-and-billing.md#studio-sign-in).

With an SMTP account set, Tayo emails a welcome letter after a first sign-in, one reminder when the studio still has no résumé 30 minutes later, and the company sheet built from the employer job boards. After `npm run build`, `npm run test:mail` sends all three through a local SMTP server. See [Email from Tayo](docs/mail.md).

[Release handover](../docs/delivery/Tayo-handover.pdf) · [Pilot and deployment](../docs/delivery/PILOT.md) · [How it is put together](docs/architecture.md) · [Accounts and billing](docs/accounts-and-billing.md) · [Email from Tayo](docs/mail.md) · [Claude in Studio](docs/ai.md) · [Design](docs/design/README.md) · [Repository overview](../README.md)
