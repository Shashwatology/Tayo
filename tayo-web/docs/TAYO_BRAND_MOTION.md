# TAYO Brand Motion & Animation Specification

## 1. Executive Summary & Motion Philosophy
TAYO's motion system is designed around the concept of **intellectual momentum and calm precision**. Rather than decorative flash, motion in TAYO communicates state change, deterministic thinking, and arrival.

- **Restraint Over Spectacle:** Animations guide user focus; they do not compete for attention.
- **Physical Grounding:** Subtle positional shifts (2px–6px) rather than aggressive springs or bouncy rotations.
- **Light-First Elegance:** Movement unfolds against a warm cream canvas (`#F8F7F3`) with crisp monochrome and restrained cobalt signal indicators.

---

## 2. Signature TAYO Loader Choreography
The primary brand reveal sequence runs for 2.0–2.5 seconds on initial entry:

| Timestamp | Phase | Visual Behavior | Easing & Physics |
|---|---|---|---|
| **0.00s – 0.25s** | Blank Canvas | Pure warm cream canvas (`#F8F7F3`). Gives user visual breath. | N/A |
| **0.25s – 0.75s** | Handwritten Stroke | A fine black path begins drawing (`pathLength: 0 -> 1`), tracing the fluid gesture of "T". | `cubic-bezier(0.33, 1, 0.68, 1)` |
| **0.75s – 1.15s** | Cursive Connection | The stroke continues seamlessly into "Ta - y - o", guided by a subtle cobalt anchor beacon. | `cubic-bezier(0.33, 1, 0.68, 1)` |
| **1.15s – 1.55s** | Wordmark Resolution | The handwritten gesture softens (`opacity: 0.2 -> 0`) as the official monochrome TAYO brand mark and wordmark resolve in place (`opacity: 0 -> 1`, `scale: 0.98 -> 1.0`). | `cubic-bezier(0.16, 1, 0.3, 1)` |
| **1.55s – 2.00s** | Progress Line | A 1px progress track appears beneath the wordmark, expanding from 0% to 100% width with a traveling 2px cobalt point. | `cubic-bezier(0.65, 0, 0.35, 1)` |
| **2.00s – 2.35s** | Settling & Anchor | The line completes. The wordmark settles with subtle optical balance. The tracking on "YOUR NEXT MOVE" emerges (`letter-spacing: 0.24em`). | `easeOut` |
| **2.35s – 2.50s** | Crossfade to Site | The entire overlay smoothly crossfades into the hero workspace (`opacity: 0`). | `cubic-bezier(0.16, 1, 0.3, 1)` |

> **Critical Brand Rule:** The handwritten stroke is exclusively the *reveal mechanism*. The persistent brand mark is the official geometric monochrome mark (`T` + `Y` + destination node).

---

## 3. Microinteractions & State Physics

### Buttons
- **Default State:** Pill shape (`rounded-full`), solid `#111111` or `#FFFFFF` with `#E7E4DC` border.
- **Hover:** Subtle brightness elevation (`bg-black/85` or `#F4F2EC`). Positional shift capped at 0px–1px.
- **Active / Press:** Tactile physical feedback with `scale(0.985)`.

### Opportunity Cards
- **Hover:** Border transitions from `#E7E4DC` to `#111111` or `#BFDBFE`.
- **Card Shift:** 2px–3px vertical elevation maximum. No aggressive scaling.

### Status Indicators (`BeaconDot`)
- **Active State:** Continuous subtle ping (`opacity: 0.4 -> 0`) with restrained cobalt `#2563EB`.
- **Verified State:** Static crisp emerald `#10B981` pip.

---

## 4. Accessibility & Reduced Motion
In strict compliance with WCAG 2.1 Level AAA:
- When `prefers-reduced-motion: reduce` is detected via CSS or JavaScript (`useReducedMotion` hook):
  - The loader bypasses multi-step stroke drawing and crossfades directly within 350ms.
  - All positional translation offsets (`yOffset`) collapse to 0.
  - Transitions switch to instantaneous opacity changes (`duration: 0.01s`).
  - Users can skip the loader at any time by clicking anywhere or pressing any key.

---

## 5. Export Previews
- **Live SVG Vector:** `/public/brand/tayo-loader.svg`
- **Marketing GIF Preview:** `/public/brand/animation/tayo-loader.gif`
- **Marketing WebM Preview:** `/public/brand/animation/tayo-loader.webm`
