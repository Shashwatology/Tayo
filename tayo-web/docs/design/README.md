# Landing journey and the earlier editorial direction

The homepage is the [landing journey](#landing-journey) described below. The handoff, which was the homepage before it, is at `/handoff` and is documented in [The handoff](../../../docs/design/handoff-review.md). The rest of this directory records the earlier editorial design. The concept image preceded implementation. Warm paper, black type, a vermilion ribbon and a serif headline tie the two product surfaces together. The landing page uses the brand mark from the repository.

Built-in ImageGen produced both images. The homepage used a compressed WebP version of the paper sculpture until the landing journey below replaced it; the file is still at `../../public/editorial/paper-steps.webp`. The reference image includes illustrative interface copy. Use the application for current features.

## Delivered files

- `tayo-concept.png` shows the original desktop design concept.
- `home-desktop.png` and `home-mobile.png` show the implemented page at 1440 and 390 pixels wide.
- `../../public/editorial/inside-tayo.mp4` is the 16-second silent film. It combines the generated artwork with browser captures of the studio walkthrough. Captions and a poster sit beside the video.
- Instrument Serif is self-hosted under the SIL Open Font License in `../../public/editorial/InstrumentSerif-OFL.txt`.

## Reproduce the film and interaction checks

From `tayo-web`, install the locked dependencies and Chromium, and make FFmpeg available on the path.

```sh
npm ci
npx playwright install chromium
npm run dev -- --port 3211
```

In another terminal, run the renderer or the homepage browser test.

```sh
node scripts/render-editorial-film.mjs http://localhost:3211
node tests/home.e2e.mjs
```

Set `TAYO_CHROMIUM` to use a specific Chrome or Chromium executable. The test checks navigation, responsive width, keyboard tabs, the mobile menu, playback, and modal dismissal. It also reads the story in its reduced-motion form and scrolls the pinned story forwards and backwards.

## Landing journey

The homepage opens on a scroll story. A student holds a résumé and lets it go. It is pinned under a flowchart of five agents, who mark it, rebuild it and leave their work beside it. The new page falls to an interviewer's desk, where it is picked up, read with a pen and stamped, and the camera pulls back to show the whole building. The code is in `../../src/components/journey`.

Where things are is a function of scroll progress in `engine.ts`, so scrolling back retraces the story. On top of that the sheet bows, leans and ripples on springs fed by its own speed, and copy and pinned notes arrive with timed transitions. The two people move as well, in two ways. Their arms are cut out of the picture as jointed parts (his upper arm and forearm, her forearm and hand) that turn about the shoulder, elbow and wrist over a plate of clean wall, so he can lower his arm after letting go and wave at the end, and she can reach down to the desk, slide her fingers under the page, pinch it and bring it up to read. Everything smaller is done by `puppet.ts`, which redraws the patch of the picture around each of them on a WebGL canvas: heads tip, chests rise with a breath, eyes blink, glance at the pointer, drop to the desk and move along a line while she reads, brows lift, a smile widens, and the fingers of her other hand drum on the desk while she waits. A hover or tap gets a gesture and a line of thought. Without WebGL the canvases stay empty, the faces are still and the arms still move. The flowchart is animated too: `flowfx.module.css` adds pulses that travel the connectors to the agent that is working, a progress line and tool chips that follow the scroll through each agent's turn, a tick when it finishes, and notes that are pinned up as each job is done. Those effects exist only in the pinned story. Below it, "What each agent does today" arrives in parts as it scrolls into view, with one small looping drawing per agent (`Miniatures.tsx`) that runs only while its row is on screen. Reduced motion, very short screens and browsers without JavaScript get the same story as stacked sections. `SmoothScroll.tsx` adds eased wheel scrolling with Lenis (a dependency added for this page) and lets the sections below the story rise into place; touch scrolling stays native.

### Artwork

- `../../public/landing/journey/building.webp` is a 2x Lanczos upscale of a 1024 x 1536 illustration the founder supplied on 27 November 2026. Its generator, model, prompt and licence terms were not supplied with it and still need to be recorded here.
- The arms are cut from the same illustration: `upperarm-student.webp` and `forearm-student.webp` for him, `forearm-hr.webp` and `hand-hr.webp` for her. `plate-student.webp` and `plate-hr.webp` are the wall behind each arm, filled in column by column from the wall above and below it, with grain copied from clean wall nearby. Under his rolled sleeve there is no picture of the arm, so the round end of his forearm is the nearest skin carried back. The parts were made at twice the artwork's size by a script that is not in the repository: a traced outline, a matte against the filled wall, and the wall's colour taken back out of the edge pixels.
- `thumb-student.webp` and `thumb-hr.webp` are the two thumbs from the same cut. Each is drawn again in front of the sheet so the page reads as pinched between thumb and fingers. `og.jpg` is a 1200 x 630 crop.
- `resume-original.webp` is page one of Shashwat Upadhyay's résumé dated 28 October 2026, rendered from the PDF he supplied. The email address and phone number were removed before rendering. The rest of the page, including co-authors' names, is readable in the image file.
- The rebuilt page, flowchart, pinned notes, pen marks, stamp and stamp tool are HTML, CSS and inline SVG. Every line on the rebuilt page is taken from that résumé; `data.ts` holds them. The role on it, the interview time and the stamp are illustrative.

### Wordmark

The header and footer use a text wordmark: "Tayo" in Georgia semibold with a coral full stop, styled in `home.module.css` (`.brand`). Systems without Georgia fall back to their own serif. The SVG marks in `../../public/brand`, the favicon and the other pages still use the earlier mark.

### Numbers tied to the artwork

Positions are in pixels of the 1024 x 1536 illustration. If the illustration changes, update these together:

- `engine.ts`: `HOLD` (sheet in the student's hand), `GRIP` (the interviewer's pinch), `REACH` (how far her elbow and wrist turn to put her hand on the desk; where the sheet lands, `DESK`, follows from it), and the blank wall at x 345 to 850 that the flowchart is pinned to.
- `engine.ts`: the joints the arms turn about (`BOY_SHOULDER`, `BOY_ELBOW`, `READER_ELBOW`, `READER_WRIST`, and the two thumbs), the `BOY` and `READER` rigs (the patch each puppet redraws, the capsule and pivot of every soft bone, and each eye), `HELD`, `BOY_THUMB_AT` and `READER_THUMB_AT`.
- `journey.module.css`: `.sheet`, `.sheetRead`, `.cast`, `.puppetBoy`, `.puppetReader`, the arm parts under `.limbs`, `.thumbStudent` and `.thumbReader`, in comments marked "Mirrored". The arm parts' boxes are listed in the comment above `.limbs`.
- `data.ts`: `ownerPicks`, the three lines the agents mark on the scanned résumé. They were measured from the PDF and must be measured again if the résumé changes.

### What the page claims

`data.ts` holds each agent's status. "Live in Studio", "Live in part" and "In build" describe the code after `main` was merged in at `1b0094b`, which brought the Studio agent desk, the wider list of job sources and the daily research run. Change a label when the feature ships. The lead agent that passes work from agent to agent is not built.

Two panels show live data. `/api/landing/pulse` counts open roles on six of the employer boards Career Studio reads. The GitHub panel calls GitHub's public API from the visitor's browser and keeps the result in memory for that tab.

## Concept prompt

Use case: ui-mockup. Design a high-fidelity premium desktop homepage concept for TAYO, a career workspace. Landscape 1536 by 1024. Restrained art-direction like a printed independent design journal, bone-white canvas, black title lettering, warm vermilion-orange used sparingly. Narrow header with TAYO on the left, Workspace, InterviewShield, Pricing on the right. Two-column hero: on left a tiny monospaced label CAREER WORKSPACE, monumental two-line editorial serif headline 'Your next move.' and a black Start your workspace button. Right is one large studio photograph of a warm white sculptural abstract stair tower made from many precisely layered sheets of ivory paper. One narrow vivid vermilion ribbon climbs the steps. Real shadows, contemporary art direction. No people, no UI trapped in a laptop, no purple or blue gradient, no stock charts. Keep the hierarchy distinct, spacious and calm. Lower edge shows an interactive product workspace preview divided by a thin rule.

## Hero artwork prompt

Use case: product-mockup. Asset type: editorial hero photograph for a premium career website, 1536x1024 horizontal. A single exquisite physical paper sculpture on a completely plain warm ivory-gray matte studio floor and seamless backdrop. A freestanding, architecturally precise monumental staircase of about 8 broad solid-looking square steps made of thousands of stacked thin ivory sheets with delicate, realistic, visible paper edges; clean straight stair flight ascends from front left toward back right. A single narrow glossy bright vermilion-red-orange ribbon lies naturally along a narrow trail up the center of each step, rises a little at the summit and flicks across the upper-right air in ONE sculptural turn. Three-quarter isometric viewpoint, believable gravity, gentle shadows, dramatic yet quiet tactile editorial photography. Fill most of the frame with the substantial paper stair sculpture; keep away from outer edges allowing use in a landscape or slightly portrait crop. Dusty warm neutral colors except the ribbon. No text, no typography, no watermark, no people, no plants, no screens, no graphic elements. World-class contemporary product design journal.
