# TAYO Motion Specification (Master V2)

## 1. The 6 TAYO Motion Categories

Every animation in TAYO must map to one of these 6 intentional categories:

| Category | Role | Typical Duration | Physics & Easing | Example |
|---|---|---|---|---|
| **01 Arrival** | Bringing content into the viewport smoothly | 500ms – 600ms | `cubic-bezier(0.16, 1, 0.3, 1)` | Initial section fade-up, page entrance |
| **02 Reveal** | Uncovering hidden or progressive information | 400ms – 700ms | `cubic-bezier(0.33, 1, 0.68, 1)` | Signature handwritten brand stroke, loader expansion |
| **03 Transformation** | Changing UI state between modes or steps | 250ms – 350ms | `cubic-bezier(0.25, 1, 0.5, 1)` | Switching opportunity stages (Profile → Understand → Discover) |
| **04 Relationship** | Illustrating connection between candidate and opportunity | 300ms – 450ms | `easeInOut` | Progress line connecting candidate profile to match score |
| **05 Confirmation** | Acknowledging tactile user input | 100ms – 150ms | Instant / `easeOut` | Button active press (`scale(0.985)`), tab switch |
| **06 Completion** | Signaling that a system computation has completed | 400ms – 500ms | `cubic-bezier(0.16, 1, 0.3, 1)` | Checkmark resolution, verified badge illumination |

---

## 2. Signature Brand Loader Sequence (2.0s – 2.5s)

```
0.00s ---------------- 0.25s ---------------- 0.75s ---------------- 1.15s ---------------- 1.55s ---------------- 2.00s ---------------- 2.35s ------ 2.50s
[ Blank Warm Canvas ]  [ Initial Stroke 'T' ] [ Cursive Flow 'Tayo' ] [ Wordmark Resolves ] [ Loading Line Grows ]  [ Settling & Settle ]  [ Crossfade into Hero ]
```

1. **0.00s – 0.25s (Blank Canvas):** Pure `#F8F7F3`. Creates visual calibration and prevents flashing.
2. **0.25s – 0.75s (Initial Gesture):** Fine `#111111` stroke begins drawing the initial crossbar and stem flourish of $T$. Guided by a 2.5px cobalt waypoint beacon.
3. **0.75s – 1.15s (Cursive Continuity):** Fluid stroke continues through $a$, $y$, $o$, completing the handwritten gesture.
4. **1.15s – 1.55s (Wordmark Resolution):** Handwritten stroke softly crossfades (`opacity: 0.2 -> 0`) as the permanent monochrome geometric TAYO mark and wordmark resolve (`scale: 0.98 -> 1.0`, `opacity: 0 -> 1`).
5. **1.55s – 2.00s (Loading Line):** 1.5px track expands from 0% to 100% width with a traveling cobalt signal node.
6. **2.00s – 2.35s (Settling & Subtitle):** Progress line completes. Subtitle `YOUR NEXT MOVE` emerges with letter-spacing tracking (`0.24em`).
7. **2.35s – 2.50s (Arrival):** Loader crossfades into the hero workspace (`opacity: 0`). User can skip at any time via click or keypress.

---

## 3. Microinteraction Guidelines

- **Buttons:**
  - Hover: Subtle background shift (`bg-[#111111]` to `bg-black/85`). Zero bouncy movement.
  - Active Press: Micro depth change: `transform: scale(0.985)`.
- **Interactive Rows & Cards:**
  - Elevation: Maximum 2px–3px vertical translation on hover (`translate-y-[-2px]`).
  - Border highlight: `#E7E4DC` transitions softly to `#111111` or `#BFDBFE` over 150ms.
- **Accordion:**
  - Chevron rotates smoothly 180° over 200ms. Content expands with clean height transition.

---

## 4. Accessibility & Reduced Motion
- When `prefers-reduced-motion: reduce` is active:
  - Loader sequence bypasses stroke paths and crossfades to hero within 300ms.
  - All positional offsets (`yOffset`, `xOffset`) collapse to 0.
  - Animations switch to simple opacity fades (`duration: 0.01ms`).
