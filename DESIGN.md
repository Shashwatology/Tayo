# Tayo design engineering rules

Preserve Tayo's editorial identity: warm paper, ink, restrained coral, serif wordmark and the résumé journey. Apple-inspired craft means interaction quality, not copying Apple branding or adding glass everywhere.

## Interaction
- Prefer immediate press feedback and explicit transition properties; no transition-all. Use short, interruptible transitions on frequently used controls, and do not block input while motion runs. For gesture-driven surfaces, use springs that preserve velocity; only introduce these where gestures are needed.
- Respect reduced motion, reduced transparency and increased contrast. Maintain visible focus, keyboard access, and browser zoom. Keep the existing opaque mobile story header for legibility.
- Use layered subtle shadows and restrained typography rather than gratuitous visual effects. Avoid generic card grids, decorative animation, and wholesale replacement of the story.

## Mobile
- Preserve 44px interactive targets on audited phone pages. Editable controls should be at least 16px to prevent Safari focus zoom. Keep user zoom enabled.
- Prefer dynamic viewport height for app shells, stable viewport height for storytelling, and safe-area spacing where content meets screen edges.
- Test 320, 390, 430, 768 and desktop widths; test short landscape, touch, keyboard, long job titles, dark theme and reduced motion. Verify on physical iOS and Android devices before asserting native behavior.

## Release gate
- Run npm test, npm run build and npm run test:browser in tayo-web. Record actual results, screenshots, regressions and deployment status. Never claim unrun tests passed.
- Maintain accurate README, public roadmap, contribution guidance and release notes. No fabricated star counts, reviews, or metrics.

References: [Emil Kowalski Apple design](https://github.com/emilkowalski/skills/tree/main/skills/apple-design), [mobile-native](https://github.com/emilkowalski/skills/tree/main/skills/mobile-native), [Apple HIG](https://developer.apple.com/design/human-interface-guidelines/).
