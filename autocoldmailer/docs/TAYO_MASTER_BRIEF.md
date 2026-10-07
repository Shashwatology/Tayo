# TAYO Master Brief & Architecture

## 1. The Vision
**TAYO** is an AI-native opportunity and career operating system. It is not an internship finder, a cold-email bot, or a job application bot.
**Core Loop:** Understand the User → Understand the World → Find Matches → Explain "Why This?" → Prepare Action → Execute (User-Controlled) → Track Outcomes → Learn.

## 2. Brand & Design Identity
* **Name:** TAYO (Pronounced: TIE-oh or TAY-oh)
* **Vibe:** Premium, modern, restrained, intelligent. (Linear × modern AI product × Aceternity-level motion).
* **Color Palette:** 92% Neutral (Near Black `#0A0A0A`, Soft White `#F7F7F5`, Graphite `#171717`) + 8% Accent (electric blue → violet).
* **Typography:** One highly legible modern grotesk family.
* **Motion:** Hardware-accelerated, purpose-driven. Motion communicates state and intelligence. No 3D everywhere—reserve WebGL/React Three Fiber for specific hero moments (e.g., an Opportunity Constellation). 
* **Logo Concepts:** A geometric T-path, T/Y convergence, or a minimal Tayo node (person → network → destination).

## 3. Product Experience & Features
* **Landing Page Sequence:** 
  - 0.0-2.7s: Luminous loader where "TAYO" is constructed via light sweep, expanding line, smooth transition to hero.
  - Hero Headline: *Your next move, intelligently mapped.*
  - Cinematic UI: Nodes representing the user's profile connecting to opportunities, resolving into the dashboard on scroll.
* **Header:** Ultra-minimal. Transparent → glass/blurred surface on scroll. (Product, How it works, Pricing, Sign in, Get started).
* **Onboarding:** Interactive capture of Education, Projects, Goals, and Data Sources (GitHub, LinkedIn, Drive).
* **Visible Agent System:** Expose the "thinking" (e.g., "Parsed resume ✓", "Mapped 18 skills ✓").
* **Command Center (Workspace):** Not a standard dashboard. Focuses on "What's moving" and "Recommended for you."
* **Signature Features:**
  - *Opportunity Twin:* An AI model for every opportunity, mapping requirements against the user's profile to expose Fit, Gaps, and Actions.
  - *TAYO Radar:* Continuously updating opportunity map.
  - *Explain This:* Expandable evidence for every AI recommendation ("Why TAYO?").

## 4. The 6-Layer Agent Architecture
1. **Understand Me:** Identity Agent, Portfolio Agent, Goal Agent.
2. **Understand the World:** Opportunity Agent, Organization Agent, People Agent.
3. **Verify:** Verification Agent, Eligibility Agent, Evidence Agent.
4. **Decide:** Matching Agent, Prioritization Agent, Strategy Agent.
5. **Act:** Resume Agent, Application Agent, Outreach Agent, Interview Agent.
6. **Learn:** Reply Agent, Follow-up Agent, Outcome Agent, Audit Agent.

## 5. Technical Stack & Orchestration
* **Frontend:** Next.js, TypeScript, Tailwind CSS, Motion, React Three Fiber (sparingly), shadcn/ui.
* **Backend:** FastAPI, Python, PostgreSQL (System of Record), SQLAlchemy, Alembic, Redis.
* **Orchestration:** n8n (Triggers, state, retries, integrations).
* **Auth:** Firebase Authentication (Google, Magic Link, Email/Password) with backend token verification.
* **Infrastructure:** Docker, Oracle VM, Nginx, HTTPS.
* **Billing:** "TAYO Runs" or "TAYO Credits" (Usage metering based on compute).

## 6. Security & Governance Rule
**Never make TAYO silently do consequential things.**
Discovery, analysis, and recommendations are automatic. Sending messages, applying, and using credentials require **explicit user consent**.

## 7. Development Phases (Gated Vertical Slices)
* **Phase 0:** Brand (tokens, typography, colors).
* **Phase 1:** Landing (loader, hero, navigation, responsive layout).
* **Phase 2:** Auth (Firebase, backend verification, session handling).
* **Phase 3:** Onboarding (profile ingestion).
* **Phase 4:** Agent Core (Identity, Portfolio, Goals, Discovery).
* **Phase 5:** Opportunity Intelligence (Matching, Twin, Radar).
* **Phase 6:** Action (Resume, application, outreach).
* **Phase 7:** Relationship (Replies, calendar).
* **Phase 8:** Billing (Metering, tiers).
* **Phase 9:** Scale (Observability, caching).
