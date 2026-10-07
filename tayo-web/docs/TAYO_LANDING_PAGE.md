# TAYO Landing Page Experience & Architecture

## 1. Core Creative Direction
TAYO is presented as a serious, intelligent global SaaS platform for researchers, students, and academic institutions. It rejects generic "AI website" tropes (spinning orbs, glowing blobs, dark neon wallpapers, fake customer numbers).

### Color Hierarchy
- **Base Canvas:** `#F8F7F3` (Warm white / soft cream)
- **Secondary Surface:** `#FCFBF8`
- **Elevated Card Surface:** `#FFFFFF`
- **Primary Text:** `#111111` (High contrast, crisp legibility)
- **Secondary Text:** `#666666`
- **Muted Text:** `#8E8B82`
- **Structural Border:** `#E7E4DC`
- **Restrained Signal Accent (8%):** `#2563EB` (Cobalt blue)

---

## 2. Central Layout Grid
- **Maximum Content Width:** `1180px` (desktop grid).
- **Alignment:** Navbar, hero headline, software preview, and narrative sections share unified vertical alignment lines.
- **Whitespace:** Generous breathing room between sections (80px–100px padding).
- **No Edge-to-Edge Bloat:** Elements remain centered and editorial.

---

## 3. Section Architecture & Narrative Flow

### 1. Navigation (`Navbar`)
- Centered floating pill navbar with soft cream background and subtle blur on scroll.
- Direct links: Product, How it works, Intelligence, Pricing.
- Primary CTA: "Get started free".

### 2. Hero (`Hero` + `HeroProductVisual`)
- Eyebrow: `YOUR NEXT MOVE`
- Main Headline: `From potential to opportunity.`
- Subcopy: Explains TAYO's profile understanding before opportunity matching.
- Visual Anchor: A realistic TAYO software workspace showing active user profile (`Shashwat Upadhyay`), live opportunity radar (`EPFL VILAB`, `Max Planck Institute`, `IIT Bombay`), match scores, and satellite constellation tags (`Research`, `Internships`, `Fellowships`, `Mentors`).

### 3. The Bottleneck (`ProblemSection`)
- Highlights why legacy search fails: fragmentation across 100+ systems, the cold email void, obscure eligibility gates, and lack of feedback.

### 4. Signature Scroll Story (`SignatureScrollStory`)
- Implements the 5-stage transformation:
  1. **Profile:** Ingesting GitHub codebases and papers.
  2. **Understand:** Trajectory and competency extraction.
  3. **Discover:** Live signal scanning across labs and grants.
  4. **Match:** Transparent evidence and prerequisites audit.
  5. **Act:** Tailored outreach memos and timeline scheduling.

### 5. Four Pillars of Intelligence (`IntelligenceGrid`)
- Understands You (Code & preprint parsing).
- Discovers (Continuous lab & fellowship crawling).
- Explains (Deterministic fit diagnostics).
- Helps You Act (Human-in-the-loop application execution).

### 6. Agent System Flow (`AgentSystemFlow`)
- 7-node collaborative pipeline:
  `Identity` → `Portfolio` → `Discovery` → `Research` → `Verification` → `Matching` → `Action`.

### 7. Interactive Product Workspace (`ProductWorkspaceDemo`)
- Live tabs: Opportunity Radar, Application Pipeline Kanban, Precision Outreach Synthesizer.

### 8. Trust & Privacy (`TrustPrivacySection`)
- Strict human-in-the-loop review guarantee (TAYO never auto-sends without confirmation).
- Zero training on user intellectual property.

### 9. Transparent Pricing (`PricingSection`)
- Scholar (Free), Fellow ($14/mo annual), Lab & Institution (Custom).

### 10. Frequently Asked Questions (`FaqSection`)
- Clear, honest answers for undergraduates, graduate students, and researchers.

### 11. Final CTA (`FinalCta`) & Footer (`Footer`)
- Confident closing invitation and structured navigation with live operational status indicator.

---

## 4. Responsive Breakpoints
- **Desktop (1280px+):** Full multi-column workspace grid with satellite orbital nodes.
- **Tablet (768px – 1024px):** Condensed workspace sidebar, clean 2-column card layouts.
- **Mobile (320px – 430px):** Single-column stacked layouts, simplified hamburger navigation, horizontal scrolling for pipeline pills, preserved touch targets.
