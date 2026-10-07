# TAYO Comprehensive Design & Product Audit (V2)
**Author:** Chief Product Officer & Creative Director / Principal Design Review  
**Date:** October 2026  
**Status:** Baseline Audit Completed — Master Directive 2.0 Action Plan  

---

## Executive Overview
The initial functional prototype of the TAYO landing experience established basic routing, SVG rendering, and a preliminary loader. However, under rigorous design critique, the experience rates approximately **3/10 visually**. It suffers from common SaaS and AI design pitfalls: card fatigue, excessive pill badges, decorative floating elements that lack software verisimilitude, unconstrained typography scales, and a segmented narrative rather than a seamless product-led journey.

This audit provides a ruthless evaluation across 17 distinct design dimensions, identifying exact failure modes, severity levels, and concrete solutions required to elevate TAYO to a **9+/10 world-class standard**.

---

## 1. Visual Hierarchy Audit
- **Problem:** The visual density is uniformly distributed across sections. Every section competes for attention with similar container radii, border weights, and background colors.
- **Why It Is Weak:** Without pronounced contrast between primary focal points and supporting context, the user’s eye wanders aimlessly. The hero headline does not stand out sharply against the product workspace below it.
- **Severity:** `HIGH`
- **Desired Solution:** Establish a strict 3-tier hierarchy: (1) Primary architectural anchors (Hero statement, Why TAYO signature interaction, Pricing core tier), (2) Secondary editorial context (dividers, section lead-ins, structured data tables), and (3) Muted technical telemetry (`#6B6B67`, monospace metadata). Remove competing decorative containers.

---

## 2. Typography Audit
- **Problem:** Over-reliance on uncalibrated default font utilities without explicit typographic tokens. Heading line heights and tracking are loose; max-widths on body paragraphs are unconstrained.
- **Why It Is Weak:** Typography alone should convey the TAYO brand even if all imagery were stripped. Currently, headings lack optical sharpness and editorial presence.
- **Severity:** `CRITICAL`
- **Desired Solution:** Implement explicit typographic scale tokens (`display-xl`, `display-lg`, `display-md`, `heading-xl`, `heading-lg`, `heading-md`, `body-lg`, `body`, `body-sm`, `meta`, `caption`) with fixed `font-size`, `line-height`, tight negative tracking (`tracking-[-0.03em]` to `tracking-[-0.01em]`), optical weights (600, 500, 400), and max-width constraints (e.g., `max-w-[42ch]` for display headers). Selectively introduce an editorial italic accent for single emphasis words.

---

## 3. Layout & Grid Audit
- **Problem:** Content shifts between centered max-width and arbitrary padding. Some sections feel crowded while others have dead space that was filled with decorative SVG curves.
- **Why It Is Weak:** Editorial restraint requires an uncompromising commitment to a single central grid (`1120px–1240px`). When elements wander outside this grid, the interface looks like an assembled template rather than an art-directed product.
- **Severity:** `HIGH`
- **Desired Solution:** Lock all sections (Navbar, Hero, Product Visual, Story, Architecture, Demo, FAQ, Footer) to a unified desktop max-width of `1180px`. Use generous vertical section padding (96px–128px) with intentional empty whitespace rather than decorative fills.

---

## 4. Navigation Audit
- **Problem:** The navbar pill feels slightly heavy, with too many border borders and redundant button padding on mobile.
- **Why It Is Weak:** Navigation should feel weightless upon landing, then gradually stabilize into a subtle translucent surface on scroll.
- **Severity:** `MEDIUM`
- **Desired Solution:** Keep the navbar ultra-minimal: TAYO lockup (left), exactly 3 clean links (*Product*, *How it works*, *Pricing*), and 2 actions (*Sign in*, *Get started*). Transition softly on scroll with a refined 1px border (`#E7E4DC`) and translucent warm cream backdrop (`#FCFBF8/80` with 8px blur).

---

## 5. Hero Audit
- **Problem:** The hero combines headline, paragraph, two buttons, orbital satellite cards, and an entire multi-pane dashboard screenshot in one dense stack.
- **Why It Is Weak:** It over-communicates before establishing core comprehension. The floating "hub nodes" (Research, Internships, Fellowships, Mentors) with dashed connecting lines feel like generic marketing art rather than real software.
- **Severity:** `CRITICAL`
- **Desired Solution:** Strip away the floating orbital constellation. Present an austere, high-impact hero:
  1. Eyebrow: `YOUR NEXT MOVE` (monospace, subtle border)
  2. Headline: Constrained two-line editorial statement: `From potential` / `to opportunity.`
  3. Precise supporting copy: `TAYO understands your profile, discovers relevant opportunities, explains what fits, and helps you take the next step.`
  4. Dual CTAs: `Get started free` (solid black pill) + `See how it works` (clean outline).
  5. The product visual below must be a real product workspace, directly showing candidate profile to matched opportunity reasoning.

---

## 6. Call-to-Action (CTA) Audit
- **Problem:** CTAs use standard shadcn button styling with generic hover transitions. The primary CTA does not sufficiently draw the eye as the single golden action path.
- **Why It Is Weak:** A SaaS landing page must have clear action physics. Buttons should feel tactile, weighted, and responsive.
- **Severity:** `MEDIUM`
- **Desired Solution:** Calibrate button microinteractions: `rounded-full`, refined border, subtle 1px elevation, and tactile `active:scale-[0.985]`. Anchor the page with an uncluttered, confident closing CTA card that reinforces zero risk.

---

## 7. Color & Palette Audit
- **Problem:** Muted text token was `#8E8B82` (too washed out), and some areas introduced competing pastel tag colors (emerald, amber, violet, cyan) simultaneously.
- **Why It Is Weak:** Violates the strict 92% Neutral / 8% Accent rule. Excessive tag colors make the site look like a kindergarten dashboard rather than an institutional research tool.
- **Severity:** `HIGH`
- **Desired Solution:** Lock the color system:
  - Base Canvas: `#F8F7F3`
  - Secondary Surface: `#FCFBF8`
  - Card/Elevated Surface: `#FFFFFF`
  - Primary Text: `#111111`
  - Muted Text: `#6B6B67`
  - Structural Border: `#E7E4DC`
  - Accent: Restrained Cobalt Blue (`#2563EB`) as the *only* primary signal. Use green strictly for verified status dots (`#10B981`), never as large background fills.

---

## 8. Product-Preview Audit
- **Problem:** The current hero preview shows a generic dashboard mockup with multiple tabs, a search input, and a sidebar that duplicates information shown later in the page.
- **Why It Is Weak:** It feels like a decorative graphic rather than an authentic product workflow that proves TAYO's core value proposition.
- **Severity:** `CRITICAL`
- **Desired Solution:** Replace the decorative mock with an authentic **TAYO Opportunity Intelligence Engine** interface that reveals the literal data transformation:
  `CANDIDATE PROFILE` → `TAYO ANALYSIS` → `OPPORTUNITY DISCOVERY` → `MATCH REASONING` → `NEXT ACTION`.
  Display real academic research data structures: specific faculty ICCV/NeurIPS preprints, verified prerequisite checkmarks, explicit gap notices ("Missing 1 recommendation letter"), and human-in-the-loop review triggers.

---

## 9. Card Overuse Audit
- **Problem:** Every single section on the page is currently a grid of rounded white cards with borders (`rounded-2xl border bg-white p-6`).
- **Why It Is Weak:** Card fatigue. The page looks like a collection of boxed containers stacked vertically. It lacks editorial rhythm, alternating surfaces, horizontal rule dividers, and structured data tables.
- **Severity:** `CRITICAL`
- **Desired Solution:** Eliminate 60% of outer card enclosures. Replace them with:
  - Fine horizontal rules (`border-t border-[#E7E4DC]`)
  - Clean two-column editorial split layouts
  - Structured data rows with subtle hover highlights
  - Large uninterrupted cream surfaces with high typographic contrast.

---

## 10. Animation & Motion Audit
- **Problem:** Animations trigger independently on scroll without an overarching motion grammar. Some transitions feel like ad-hoc Framer Motion effects.
- **Why It Is Weak:** Premium motion must feel authored and purposeful. It must belong to explicit motion categories.
- **Severity:** `HIGH`
- **Desired Solution:** Establish the 6 TAYO Motion Categories:
  `01 Arrival`, `02 Reveal`, `03 Transformation`, `04 Relationship`, `05 Confirmation`, `06 Completion`.
  Use consistent cubic-bezier curves (`[0.16, 1, 0.3, 1]` for arrival; `[0.65, 0, 0.35, 1]` for progress lines). Eliminate motion when it no longer serves an instructional purpose.

---

## 11. Accessibility (a11y) Audit
- **Problem:** Some interactive tabs use `<button>` without full ARIA role associations (`role="tab"`, `aria-selected`, `aria-controls`), and focus states rely on browser defaults in certain subcomponents.
- **Why It Is Weak:** Does not meet WCAG 2.2 AA standards for keyboard and screen reader users.
- **Severity:** `HIGH`
- **Desired Solution:** Implement complete semantic markup: `role="tablist"`, `role="tab"`, `aria-selected`, `tabIndex`, distinct `:focus-visible` styling (`ring-2 ring-[#2563EB]/40 ring-offset-2`), and comprehensive `prefers-reduced-motion` compliance across all components.

---

## 12. Performance Audit
- **Problem:** Redundant bundle imports in some section components; multiple inline SVG icons without unified viewBox optimization.
- **Why It Is Weak:** Increases JavaScript execution latency and potential layout shift (CLS).
- **Severity:** `MEDIUM`
- **Desired Solution:** Tree-shake Lucide icon imports, utilize SVG symbols/optimized paths, ensure zero client-side layout shifts by fixing component aspect ratios, and maintain static pre-rendering with Next.js Turbopack.

---

## 13. Responsive Design Audit
- **Problem:** On mobile (320px–390px), horizontal padding squeezes card content, and multi-column tables cause visual crowding.
- **Why It Is Weak:** Mobile should not feel like a shrunken desktop; it must feel intentionally art-directed for single-column touch interaction.
- **Severity:** `HIGH`
- **Desired Solution:** Design dedicated mobile view states: stack multi-pane workspace views into clean vertical steps, optimize touch targets to minimum 44px × 44px, simplify the signature loader, and prevent any horizontal overflow.

---

## 14. Brand & Logo Audit
- **Problem:** Brand assets are currently scattered. We lack the full asset suite: favicon, app icon, inverted marks, and standardized clear-space definitions.
- **Why It Is Weak:** A global SaaS company requires an airtight brand asset system across light, dark, favicon, and icon contexts.
- **Severity:** `HIGH`
- **Desired Solution:** Standardize and export the official asset suite:
  - `tayo-mark.svg`
  - `tayo-wordmark.svg`
  - `tayo-lockup.svg`
  - `tayo-favicon.svg`
  - `tayo-app-icon.svg`
  - `tayo-mark-inverse.svg`
  - `tayo-wordmark-inverse.svg`
  - `tayo-lockup-inverse.svg`
  Enforce the rule: the handwritten cursive is exclusively the reveal mechanism, while the geometric monochrome mark is the sole permanent brand mark.

---

## 15. Copy & Content Hierarchy Audit
- **Problem:** Certain sections have generic AI marketing phrasing ("continuous intelligent system", "autonomous agents collaborate").
- **Why It Is Weak:** Sounds like buzzword-heavy AI generation. TAYO is an elite, serious platform for researchers and ambitious talent.
- **Severity:** `HIGH`
- **Desired Solution:** Rewrite copy with restrained, authoritative, editorial precision:
  - Clear explanations of who TAYO is for (students, researchers, labs).
  - Concrete nouns (papers, preprints, PIs, grant numbers, fellowships, deadlines).
  - Short, unpretentious sentences.

---

## 16. Information Architecture Audit
- **Problem:** Currently, sections 5 (Intelligence Grid) and 7 (Product Workspace Demo) communicate overlapping ideas. The signature scroll story only has 5 steps instead of the 6 core stages.
- **Why It Is Weak:** Causes fatigue and redundant scrolling.
- **Severity:** `HIGH`
- **Desired Solution:** Re-align to the Master 2.0 Information Architecture:
  1. `NAV`
  2. `HERO`
  3. `PRODUCT EXPERIENCE (Hero Anchor)`
  4. `THE BOTTLENECK`
  5. `THE 6-STAGE SCROLL STORY (Profile → Understand → Discover → Verify → Match → Act)`
  6. `PRODUCT ARCHITECTURE (Customer-facing: Understand → Discover → Intelligence → Action → Relationship)`
  7. `SIGNATURE INTERACTION: "WHY TAYO?" (Deep reasoning inspection)`
  8. `AGENT ACTIVITY (Deterministic state tracker)`
  9. `TRUST & SOVEREIGNTY (Human-in-the-loop guarantee)`
  10. `PRICING (Scholar / Fellow / Lab)`
  11. `FAQ`
  12. `FINAL CTA`
  13. `FOOTER`

---

## 17. Trust & Credibility Audit
- **Problem:** The interface previously showed a placeholder star rating ("4.9/5") and placeholder reviewer heads.
- **Why It Is Weak:** Fabricated social proof immediately destroys credibility with serious academics and engineers.
- **Severity:** `CRITICAL`
- **Desired Solution:** Completely remove all fake metrics, fake reviews, fake customer numbers, and fake testimonials. Ground all trust in verifiable product mechanics: deterministic data matching, transparent publication citations, strict human-in-the-loop confirmation, and zero model training on user IP.

---

## Summary Action Matrix
| Domain | Issue Summary | Severity | Target Phase |
|---|---|---|---|
| Typography | Lack of explicit tokens, loose line heights | `CRITICAL` | Phase B — Design System |
| Hero Visual | Decorative orbital pills instead of real product | `CRITICAL` | Phase C — Hero Redesign |
| Card Overuse | Visual container fatigue across all sections | `CRITICAL` | Phase C — Layout Refactoring |
| Trust & Social Proof | Placeholder metrics/ratings risk | `CRITICAL` | Phase C — Copy & Proof Cleanup |
| Brand Assets | Missing favicon, app icon, inverse assets | `HIGH` | Phase B — Brand System |
| Scroll Story | 5 stages instead of 6 canonical stages | `HIGH` | Phase D — Signature Narrative |
| Why TAYO | Needs signature standalone reasoning interaction | `HIGH` | Phase D — Signature Feature |
| Accessibility | ARIA attributes and focus rings incomplete | `HIGH` | Phase E — QA & Polish |
