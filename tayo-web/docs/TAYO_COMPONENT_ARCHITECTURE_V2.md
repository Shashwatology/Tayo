# TAYO Component Architecture (Master V2)

## 1. Directory Structure

```
src/
├── app/
│   ├── favicon.ico
│   ├── globals.css         # Single source of truth for tokens & typography
│   ├── layout.tsx          # Root layout, fonts, metadata
│   └── page.tsx            # Main landing orchestrator
├── components/
│   ├── brand/
│   │   ├── Logo.tsx        # Vector mark, wordmark, lockup
│   │   └── TayoLoader.tsx  # 2.5s signature reveal loader
│   ├── navigation/
│   │   └── Navbar.tsx      # Minimal floating pill navbar
│   ├── hero/
│   │   ├── Hero.tsx        # Editorial display statement & CTAs
│   │   └── HeroProductVisual.tsx # De-cluttered realistic product engine
│   ├── motion/
│   │   ├── MotionPrimitives.tsx # FadeIn, StaggerContainer, BeaconDot
│   │   └── LoadingLine.tsx      # Minimal progress track
│   ├── sections/
│   │   ├── ProblemSection.tsx          # The Bottleneck
│   │   ├── SignatureScrollStory.tsx    # 6-Stage Narrative (01-06)
│   │   ├── ProductArchitecture.tsx     # Understand → Discover → Intelligence → Action → Relationship
│   │   ├── WhyTayoSection.tsx          # Signature "Why TAYO?" Evidence Inspector
│   │   ├── AgentActivitySection.tsx    # Real-feeling deterministic activity telemetry
│   │   ├── ProductWorkspaceDemo.tsx    # Interactive Workspace (Radar, Kanban, Outreach)
│   │   ├── TrustPrivacySection.tsx     # Sovereignty & Anti-Spam Charter
│   │   ├── PricingSection.tsx          # Honest tiers ($0, $14/mo, Lab)
│   │   ├── FaqSection.tsx              # Accessible Q&A
│   │   ├── FinalCta.tsx                # Confident closing action
│   │   └── Footer.tsx                  # Structured editorial footer
│   └── ui/
│       ├── badge.tsx       # Standardized indicator chips
│       ├── button.tsx      # Tactile pill buttons
│       ├── card.tsx        # Clean structural surfaces
│       └── input.tsx       # Form inputs
└── lib/
    └── utils.ts            # Class merging utility
```

---

## 2. Information Architecture & Content Flow

The landing page follows a strict, logical customer-facing progression:

1. **NAV:** Weightless floating navigation (`TAYO` | `Product`, `How it works`, `Pricing` | `Sign in`, `Get started`).
2. **HERO:** Constrained typography: *YOUR NEXT MOVE* → *From potential to opportunity.*
3. **PRODUCT EXPERIENCE (Hero Anchor):** Realistic TAYO software window showing Candidate Profile → TAYO Analysis → Opportunity Discovery → Match Reasoning → Next Action.
4. **THE BOTTLENECK:** Highlights fragmented systems, the cold email void, and hidden eligibility gates.
5. **THE 6-STAGE SCROLL STORY:**
   - 01 Profile
   - 02 Understand
   - 03 Discover
   - 04 Verify
   - 05 Match
   - 06 Act
6. **PRODUCT ARCHITECTURE:** Customer-facing system loop (*Understand* → *Discover* → *Intelligence* → *Action* → *Relationship*).
7. **SIGNATURE INTERACTION: "WHY TAYO?":** Expandable evidence inspector showing exact research overlap, skill alignment, prerequisites, and missing requirements.
8. **AGENT ACTIVITY:** Real-feeling deterministic state visualization (*Profile analyzed* ✓, *Opportunities discovered* ✓, *Eligibility checked* ✓, *Matching* ●, *Preparing recommendations* ○).
9. **REAL PRODUCT INTERFACE:** Interactive tabs demonstrating Opportunity Radar, Application Pipeline Kanban, and Precision Outreach Synthesizer.
10. **TRUST & PRIVACY:** Human-in-the-loop guarantee, anti-spam commitment, zero training on user IP.
11. **PRICING:** Scholar ($0), Fellow ($14/mo), Lab & Institution.
12. **FAQ:** Clear answers on methodology, spam prevention, and undergraduate eligibility.
13. **FINAL CTA:** Confident closing banner.
14. **FOOTER:** Editorial site map with live operational status indicator.
