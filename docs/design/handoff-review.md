# Tayo — The handoff

The page at `/handoff` follows one fictional student’s résumé from his hands into the Studio and down onto a hiring desk. It was the homepage until the landing journey took its place; that page is described in [the landing journey notes](../../tayo-web/docs/design/README.md#landing-journey). Aman remains standing. The hiring manager lifts the revised sheet, reads it and physically stamps “Selected.” The outcome belongs to the fictional reviewer.

Play the 24-second handoff, scroll in either direction or choose a chapter. Scrolling, touch gestures and navigation keys pause playback. The chapter buttons support arrow keys, Home and End. Reduced motion offers direct chapter selection. A skip link leads to the workspace and a text transcript. The rewrite displays Aman’s original project line alongside the revision backed by his files. The legacy review address redirects to `/handoff`.

## Motion and artwork

GSAP ScrollTrigger drives a reversible timeline. A single subdivided A4 surface is projected through a perspective camera, with curvature, twist, lighting and a changing cast shadow. The intake masks material below its slot and changes the texture inside the machine. At the desk, the near corner touches first, the sheet slides to rest and its shadow tightens against the wood. Each hand grasps an edge and holds it through pickup, reading and set-down. The printed face turns toward the reviewer. An overhead view shows the stamp descending, pressing and lifting to reveal the ink. Scrubbing backward restores each contact and removes the impression. [Watch the desk scene recorded from the website](https://tayo-topaz.vercel.app/handoff/hr-desk.mp4)

The loader projects three hinged paper panels in 3D while the scene loads. The illustrations of the people are based on the original ImageGen photographs. The intake uses a generated product photograph registered to the measured paper slot. Registered clean plates, arm and grip layers, and a separate stamp hand allow actual movement of the paper. This revision used zero additional Flow credits. Instrument Serif is bundled under the SIL Open Font License.

Aman’s full-size A4 is available at `/sample-resume`. The sample uses synthetic campus help-desk exports. Its two Python examples and output CSV are linked in the source section, and the browser’s print view produces a selectable one-page résumé.

## Agent desk

Open `/studio?tab=agents`. Tayo Head groups five tools. The candidate selects which one to run. Source extraction, role matching and draft preparation use deterministic logic.

| Tool | Operation |
| --- | --- |
| Outreach | Prepare a referral draft from a saved role and source evidence. Review the message and recipient before sending through the Google consent flow. |
| Research | Search a selected employer or marketplace through its feed and save the original listing. |
| Résumé Design | Rank project excerpts for a role, edit the résumé and print or save it as an A4 PDF. |
| Scheduler | Create a private one-hour Google Calendar event for a confirmed local time after authorization. |
| Evidence Check | Fetch public repository metadata from GitHub. The candidate describes and confirms their contribution before adding it to their profile. |

The Chrome Assisted Apply extension fills supported contact fields when the candidate requests it. The candidate reviews and submits the employer form. Its download is available under Job discovery and Account & data.

## Daily research

The collection checks 47 employer boards across Greenhouse, Lever and Ashby, plus Freelancer projects and the We Work Remotely RSS feed. LinkedIn, Fiverr and WeWork careers accept manually supplied links. A live run on 27 November 2026 received responses from all 49 feeds and found 9,741 distinct source URLs. Results can change between runs.

With the Next app running, set `TAYO_RESEARCH_BASE` to its origin and run `node scripts/research-daily.mjs path/to/openings.json` from `tayo-web` on Node 24. The snapshot records a timestamp, results per source and deduplicated listing URLs. The GitHub Actions workflow schedules the same collection at 06:47 India time on the default branch and retains each snapshot for seven days.

Authenticated Gmail and Calendar actions require the configured Firebase project, enabled Google APIs and account consent. [Account and billing setup](../../tayo-web/docs/accounts-and-billing.md)

## Service documentation

[Greenhouse](https://docs.greenhouse.io/job-board.html) · [Lever](https://github.com/lever/postings-api) · [Ashby](https://developers.ashbyhq.com/docs/public-job-posting-api) · [Freelancer](https://developers.freelancer.com/) · [We Work Remotely](https://weworkremotely.com/remote-job-rss-feed) · [GitHub repository metadata](https://docs.github.com/en/rest/repos/repos#get-a-repository) · [Gmail](https://developers.google.com/workspace/gmail/api/guides/sending) · [Google Calendar](https://developers.google.com/workspace/calendar/api/guides/create-events)
