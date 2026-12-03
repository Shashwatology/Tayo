# Email from Tayo

Tayo sends three letters, all over SMTP, all to the Google address of the signed-in account and to nobody else.

| Letter | When | Sent by |
| --- | --- | --- |
| Welcome | Once, after an account's first sign-in | POST `/api/auth/session`, after the response has gone out |
| Résumé reminder | Once, when the studio still has no résumé 30 minutes after that first sign-in | GET `/api/cron/resume-reminders`, called by a scheduler |
| Company sheet | When the person builds their career map, and again when they press Email me this sheet | POST `/api/studio/sheet` |

With no mail account configured nothing is sent and nothing else changes: sign-in, the studio and the sheet download all work, and the studio says that mail is off.

The company sheet itself, how openings are matched and what the Excel file holds are described in [architecture.md](architecture.md#résumé-to-company-sheet). For it the browser sends the name, the target role and the names of the skills and fields found in the résumé. The résumé text is not sent.

| Welcome | Reminder | Company sheet |
| --- | --- | --- |
| ![The welcome letter](mail/welcome.png) | ![The reminder letter](mail/reminder.png) | ![The company sheet letter](mail/sheet.png) |

The pictures use sample numbers. The letters are in `src/lib/mail/letters.ts`. Each has a plain-text and an HTML part. They greet by first name, link only to the site they were sent from, and every one carries the line "Tayo does not promise interviews or offers." The résumé text is never part of a letter.

## What is stored

One Firestore document per account at `accounts/{uid}`, written only by the server. The Firestore rules do not open this collection, so no browser can read or write it.

| Field | Meaning |
| --- | --- |
| `email`, `name` | The verified Google address and display name from the sign-in token, refreshed at each sign-in |
| `createdAt` | First sign-in |
| `welcomeAt`, `welcomeTries`, `welcomeTriedAt` | Whether the welcome letter went out, and how often it was tried |
| `resumeAt` | When the studio first reported a résumé. Only this fact is stored, never the résumé |
| `remindAt` | When the reminder falls due. Removed once it is sent, cancelled or given up |
| `remindedAt`, `remindTries` | Whether the reminder went out, and how often it was tried |
| `sheetAt`, `sheetDay`, `sheetsToday` | Limits on sheet letters: one a minute, twelve a day |

Times are milliseconds since 1970. To erase an account's mail record, delete its document in the Firebase console. The account is then treated as new at its next sign-in and is welcomed again.

## How each letter is kept to one

- **Welcome.** The first sign-in creates the document inside a Firestore transaction. If SMTP is configured, that transaction reserves a welcome attempt. A later sign-in can make the first attempt once SMTP is configured or retry a refused letter at least a minute later, up to three attempts in all. Sign-in completes before the letter is sent.
- **Reminder.** The scheduler asks for accounts whose `remindAt` has passed. For each it first moves `remindAt` ten minutes into the future inside a transaction, then sends, then marks the reminder as sent. Two schedulers running at once therefore send one letter. A refused letter is retried on a later run, three times in all, then dropped without ever being marked as sent.
- **Résumé in the meantime.** When the person builds their career map, the browser posts to `/api/account/resume` with its Firebase ID token and no body. A valid company sheet request also records the résumé before contacting employer boards. Both remove `remindAt`. The claim step checks `resumeAt` again, so a résumé recorded before the scheduler claims the reminder stops the letter.
- **Sheet.** At most one a minute and twelve a day per account, so the route cannot be used to flood an inbox. The recipient is always the caller's own verified address.

`src/lib/mail/journal.ts` holds these rules as plain functions over a small store interface. `src/lib/mail/book.ts` is the Firestore store.

## Switching it on

Mail needs the Studio sign-in to be set up first (see [accounts-and-billing.md](accounts-and-billing.md#studio-sign-in)): a letter is only ever sent to a verified signed-in address. It also needs the Firestore database.

```dotenv
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=the-sending-address@gmail.com
SMTP_PASS=the app password
# Optional
MAIL_FROM=Tayo <the-sending-address@gmail.com>
MAIL_REPLY_TO=
RESUME_REMINDER_MINUTES=30
CRON_SECRET=a long random string
TAYO_APP_ORIGIN=https://your-tayo-domain.example
```

1. **A sending account.** For Gmail, turn on 2-Step Verification for the account, create an app password at <https://myaccount.google.com/apppasswords> and use it as `SMTP_PASS`. The account's own password does not work and must not be used. Gmail limits a consumer account to about 500 recipients a day, which suits a pilot. Any SMTP provider works the same way with its own host, port, user and password.
2. **Encryption.** Port 465 uses TLS from the first byte. On any other port the app requires STARTTLS before it sends the password and gives up if the server does not offer it. `SMTP_SECURE=true` or `false` overrides the choice made from the port.
3. **Local.** Put the values in `tayo-web/.env.local` and restart `npm run dev`.
4. **Production.** Add the same values to the Vercel project's environment variables and redeploy. They are read when a request runs, so none of them needs the `NEXT_PUBLIC_` prefix.
5. **Links in letters** point at `TAYO_APP_ORIGIN` when it is set, otherwise at Vercel's production address, otherwise at the address the request came in on.
6. **Check the settings.** `npm run check:setup` in `tayo-web` logs in to the SMTP server with the values in `.env.local` and reports what it finds, along with the Firebase and scheduler settings. `npm run check:setup -- --mail-to you@example.com` also sends one real welcome letter to that address.
7. **Check a real sign-in.** Sign in with a Google account that has never signed in before. The server log prints `Tayo letter sent` with `kind: "welcome"`. A failure prints `Tayo mail step failed` with a short code such as `EAUTH` (wrong user or password) or `ETIMEDOUT`. Logs never contain an address, a name or a letter's text.

## The reminder's schedule

`/api/cron/resume-reminders` does nothing unless the request carries `Authorization: Bearer <CRON_SECRET>`. With `CRON_SECRET` unset, or shorter than 16 characters, the route answers 401 to everyone.

Two schedulers call it:

- **GitHub Actions**, `.github/workflows/resume-reminders.yml`, every ten minutes. It needs a repository secret named `CRON_SECRET` with the same value as the deployment's, and it calls `https://tayo-topaz.vercel.app` unless the repository variable `TAYO_SITE` names another address. Without the secret the job ends with a notice and sends nothing. GitHub can start a scheduled run several minutes late, so a reminder arrives between 30 and roughly 45 minutes after sign-in. GitHub also pauses schedules in a repository that has had no activity for 60 days.
- **Vercel Cron**, in `vercel.json`, once a day as a backstop. Vercel sends the secret by itself when `CRON_SECRET` is set in the project. The Hobby plan allows only daily schedules, which is why this is not the main one.

The route returns counts such as `{"due":2,"sent":2,"failed":0,"skipped":0,"mail":true}`. One run takes up to 25 due accounts, oldest first, and processes up to five at a time. The next run can pick up the rest.

To try the reminder without waiting, set `RESUME_REMINDER_MINUTES=1`, sign in with a new account and call the route:

```sh
curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/resume-reminders
```

## Without Firestore, on one machine

`TAYO_ACCOUNT_BOOK=memory` keeps the account records in the server process instead of Firestore. It is for trying the flow locally and for the tests. Records vanish when the process stops, and a Vercel deployment ignores the setting because its instances do not share memory. The same setting moves the daily count of Claude requests into the process ([ai.md](ai.md#daily-limit-per-account)).

## Scheduled recruiter outreach

In Studio, open Outreach or an application in Tracker. Review the recipient, subject, message and local send time, then approve that individual email. The queue shows its status and lets you cancel until delivery starts. Tayo sends through the configured SMTP account and uses the verified Firebase email as Reply-To. For an immediate send from your own Gmail account, use the Gmail action.

Scheduled outreach requires real Firestore. Deploy the Firestore indexes from the web folder and wait for the `scheduledOutreach.runAt` collection group index to finish building. Configure SMTP and `CRON_SECRET` on the deployment and set `TAYO_OUTREACH_ALLOWED_UIDS` to the comma-separated Firebase Auth UIDs approved for the pilot.

For the GitHub Actions scheduler, add the same `CRON_SECRET` as a repository secret, set the `TAYO_SITE` repository variable to the deployment's HTTPS origin, and set `TAYO_OUTREACH_SCHEDULER=true` as a repository variable after the workflow reaches the default branch. The workflow calls `POST /api/cron/scheduled-outreach` every five minutes. Another platform can call the same endpoint with the bearer secret.

Each run can attempt one approved message. Delivery starts at or after the selected time and may be delayed by a scheduler run or messages ahead in the queue. A pilot account can approve up to five new messages per UTC day. An unconfirmed SMTP attempt is never retried automatically. Check with the recipient or the SMTP provider before scheduling a replacement. Messages more than 24 hours overdue are skipped, and their status is unconfirmed.

Recipient and subject are retained for the queue history. The email body and reply address are removed from the queue record when it is sent, canceled or marked unconfirmed. Firestore TTL removes the remaining record 30 days after its scheduled time.

## Tests

No test sends mail to a real mailbox.

- `npm test` runs `tests/mail.test.mjs`: the settings rules, the three letters (wording, escaping, links, plurals) and the once-only rules for the welcome, the reminder and the sheet, including two schedulers at once and a mail server that refuses.
- After `npm run build`, `npm run test:mail` starts the production bundle next to a local SMTP server and a stand-in for Firebase Auth. Every letter travels over SMTP with a login and is read back as the recipient would receive it. It covers the first sign-in, a repeated sign-in, an unverified address, the scheduler's secret, the reminder before and after its wait, a résumé that cancels it, a mail server that refuses, a wrong password, mail switched off and the company sheet arriving as an attachment.
- The [account cloud HTTP suite](accounts-and-billing.md#tests) uses the Auth and Firestore emulators and a local SMTP inbox to test outreach approval, account isolation, cancellation, concurrent scheduler calls and an interrupted attempt.
