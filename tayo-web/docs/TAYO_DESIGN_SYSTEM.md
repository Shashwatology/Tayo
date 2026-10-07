# TAYO Design System

## 1. Brand Philosophy
TAYO is premium, intelligent, calm, and trustworthy. It is a modern, global SaaS platform. The visual hierarchy relies on typography, spacing, contrast, composition, and intentional motion. 

**Avoid:** Excessive gradients, glassmorphism, glowing effects, generic 3D, and random animation.

## 2. Color System
TAYO utilizes a 92% neutral to 8% accent ratio. Dark mode is the primary identity, but Light mode is fully supported.

### Dark Mode (Primary)
*   **Background:** `#090909`
*   **Surface:** `#111111`
*   **Surface Elevated:** `#171717`
*   **Border:** `#262626`
*   **Muted:** `#737373`
*   **Text (Foreground):** `#F5F5F5`
*   **Secondary Text:** `#A3A3A3`
*   **White:** `#FFFFFF`

### Light Mode
*   **Background:** `#FAFAF8`
*   **Surface:** `#FFFFFF`
*   **Border:** `#E8E8E5`
*   **Text (Foreground):** `#111111`
*   **Secondary Text:** `#666666`

### Accents (Used Sparingly)
*   **Primary Blue:** `#2563FF`
*   **Accent Violet:** `#6D4AFF`
*   **Accent Cyan:** `#22C7E8`

## 3. Typography
**Primary Font:** Geist Sans
**Monospace:** Geist Mono

*   **Display:** Very large, tight tracking, high weight.
*   **H1:** Strong but clean.
*   **H2:** Confident.
*   **H3:** Compact.
*   **Body:** High readability.
*   **Metadata:** Small, restrained.

## 4. Spacing System
Generous whitespace. Reusable tokens (via Tailwind spacing utilities).

## 5. Radius
Restrained and refined.
*   **Small:** 8px (`rounded-md` in Tailwind defaults to 6px, adjust to 8px)
*   **Medium:** 12px
*   **Large:** 16px
*   **Hero / Major Surfaces:** 20px–24px

## 6. Motion Principles
Animations must be fast, smooth, and intentional. They communicate state and hierarchy.
*   **Supported Primitives:** FadeIn, FadeUp, Reveal, Stagger, ScaleIn, HoverLift, MagneticButton, PageTransition, BlurReveal, LoadingLine.
*   **Reduced Motion:** Strictly respected. Essential transitions preserve usability without decorative movement.

## 7. Accessibility
Keyboard navigation, focus states, ARIA compliance, adequate contrast, and reduced motion support are non-negotiable.

## 8. Logo Usage
*   Geometric symbol: T + Y + movement/path + destination.
*   Works in monochrome down to 16x16.
*   Assets: `tayo-wordmark.svg`, `tayo-mark.svg`, `tayo-lockup.svg`.
