# Previous editorial design direction

The current homepage and film are documented in [The handoff](../../../docs/design/handoff-review.md). This directory records the earlier editorial design. The concept image preceded implementation. Warm paper, black type, a vermilion ribbon and a serif headline tie the two product surfaces together. The landing page uses the brand mark from the repository.

Built-in ImageGen produced both images. The homepage uses a compressed WebP version of the paper sculpture. The reference image includes illustrative interface copy. Use the application for current features.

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

Set `TAYO_CHROMIUM` to use a specific Chrome or Chromium executable. The test checks navigation, responsive width, keyboard tabs, the mobile menu, playback, and modal dismissal.

## Concept prompt

Use case: ui-mockup. Design a high-fidelity premium desktop homepage concept for TAYO, a career workspace. Landscape 1536 by 1024. Restrained art-direction like a printed independent design journal, bone-white canvas, black title lettering, warm vermilion-orange used sparingly. Narrow header with TAYO on the left, Workspace, InterviewShield, Pricing on the right. Two-column hero: on left a tiny monospaced label CAREER WORKSPACE, monumental two-line editorial serif headline 'Your next move.' and a black Start your workspace button. Right is one large studio photograph of a warm white sculptural abstract stair tower made from many precisely layered sheets of ivory paper. One narrow vivid vermilion ribbon climbs the steps. Real shadows, contemporary art direction. No people, no UI trapped in a laptop, no purple or blue gradient, no stock charts. Keep the hierarchy distinct, spacious and calm. Lower edge shows an interactive product workspace preview divided by a thin rule.

## Hero artwork prompt

Use case: product-mockup. Asset type: editorial hero photograph for a premium career website, 1536x1024 horizontal. A single exquisite physical paper sculpture on a completely plain warm ivory-gray matte studio floor and seamless backdrop. A freestanding, architecturally precise monumental staircase of about 8 broad solid-looking square steps made of thousands of stacked thin ivory sheets with delicate, realistic, visible paper edges; clean straight stair flight ascends from front left toward back right. A single narrow glossy bright vermilion-red-orange ribbon lies naturally along a narrow trail up the center of each step, rises a little at the summit and flicks across the upper-right air in ONE sculptural turn. Three-quarter isometric viewpoint, believable gravity, gentle shadows, dramatic yet quiet tactile editorial photography. Fill most of the frame with the substantial paper stair sculpture; keep away from outer edges allowing use in a landscape or slightly portrait crop. Dusty warm neutral colors except the ribbon. No text, no typography, no watermark, no people, no plants, no screens, no graphic elements. World-class contemporary product design journal.
