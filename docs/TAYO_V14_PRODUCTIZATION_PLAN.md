# TAYO — V14 REAL MVP PRODUCTIZATION PLAN
**Directive:** Stop Adding New External Services. Productize What Exists.  
**Version:** V14.0  
**Priority:** P0 / P1  
**Date:** 2026-10-06  

---

## 1. Executive Summary & Audit Findings

### What Already Works
1. **Backend Agent Core**:
   - `DocumentParser`, `PortfolioIngestionAgent`, `ProfileManager` for candidate resume understanding.
   - `OpportunityManager`, `OpportunityDeduplicator`, `DeterministicClassifier` for opportunity indexing.
   - `OpportunityResearchAgent`, `VerificationAgent` for citation grounding and contradiction checks.
   - `MatchingEngineAgent`, `GapAnalysisAgent`, `ActionPlannerAgent` for fit breakdown, gap discovery, and step generation.
   - `OutreachDraftAgent` and `HumanApprovalGate` for grounded draft synthesis and strict approval enforcement.
   - `ResearchOrchestrator` integrating Tavily, Exa, Firecrawl, OpenAlex.
   - `EmailRouter` delivering via Resend with failover and `AUTO_SEND=false` safety lock.
2. **AI Providers**:
   - Google Gemini: **LIVE & HEALTHY** (primary reasoning, synthesis, drafting).
   - Groq: **LIVE & HEALTHY** (fast classification and extraction).
   - OpenRouter: **LIVE & HEALTHY** (fallback gateway).
3. **Database**:
   - SQLite local with 44 physical tables, including authentic user profile `user_shashwat_upadhyay`, opportunities, sources, and citations.

### What is Partially Implemented or Disconnected
1. **Missing Backend REST Endpoints**:
   - No endpoints exist for `/api/v1/matches` (list matches, run match).
   - No endpoints exist for `/api/v1/matches/{match_id}/gaps` and `/api/v1/matches/{match_id}/action-plan`.
   - No endpoints exist for `/api/v1/outreach` (list drafts, generate draft, edit draft, approve draft, reject draft).
   - No user-centric `/api/v1/dashboard` endpoint returning dynamic statistics for the authenticated user.
   - No interactive discovery endpoint `/api/v1/opportunities/discover-interactive` accepting query intent from the UI.
2. **Frontend Disconnections**:
   - `tayo-web` currently only renders static landing marketing sections on `/`.
   - No frontend pages exist for `/login`, `/signup`, `/onboarding`, `/dashboard`, `/opportunities`, or `/outreach`.
   - `src/lib/api.ts` lacks authentication methods (`login`, `signup`, `getMe`) and token persistence, and targets mismatched endpoints (`/api/v1/profile/me` instead of `/api/v1/profile`).

---

## 2. Product Architecture & File Change Matrix

### Backend Files to Add / Modify (`autocoldmailer/`)
| File | Action | Purpose |
| :--- | :--- | :--- |
| `app/routers/v1_matches.py` | **CREATE** | Expose match computation, match list, match detail with "Why Matched" breakdown and citations |
| `app/routers/v1_outreach.py` | **CREATE** | Expose outreach draft retrieval, generation, editing, and `HumanApprovalGate` actions |
| `app/routers/v1_dashboard.py` | **CREATE** | Authenticated user dashboard metrics (profile score, match count, pending actions, approvals) |
| `app/routers/v1_profile.py` | **MODIFY** | Add `GET /api/v1/profile/me` returning current authenticated user profile |
| `app/routers/v1_opportunities.py` | **MODIFY** | Add `POST /api/v1/opportunities/discover-interactive` for live researcher query discovery |
| `app/main.py` | **MODIFY** | Mount `v1_matches.router`, `v1_outreach.router`, and update `v1_dashboard.router` |
| `app/schemas.py` | **MODIFY** | Add typed request/response contracts for matches, gaps, action plans, outreach, and dashboard |

### Frontend Files to Add / Modify (`tayo-web/`)
| File | Action | Purpose |
| :--- | :--- | :--- |
| `src/lib/api.ts` | **MODIFY** | Add auth methods (`login`, `signup`, `getMe`), session storage, match/outreach/dashboard methods |
| `src/lib/auth-context.tsx` | **CREATE** | React context managing session state, user identity, login/logout, and route protection |
| `src/app/login/page.tsx` | **CREATE** | Authentication login view with form validation, error handling, and redirection |
| `src/app/signup/page.tsx` | **CREATE** | Registration view with validation and redirection to `/onboarding` |
| `src/app/onboarding/page.tsx` | **CREATE** | 3-step CV upload, progress indicator, and profile review workflow |
| `src/app/dashboard/page.tsx` | **CREATE** | Authenticated command center answering "What should I do next?" |
| `src/app/opportunities/page.tsx` | **CREATE** | Opportunity Radar workspace with filters, pagination, and match inspection |
| `src/app/opportunities/[id]/page.tsx` | **CREATE** | Grounded "Why TAYO?" Evidence Experience, Gap Analysis, Action Plan, and Draft CTA |
| `src/app/outreach/page.tsx` | **CREATE** | Outreach Review Workspace with draft editor, evidence modal, and Human Approval Gate |
| `src/components/navigation/Navbar.tsx` | **MODIFY** | Add active navigation links to Dashboard, Opportunities, Outreach, and Auth state |

---

## 3. Detailed Phase Execution Roadmap

### Phase 1: AI Provider Prioritization
- Configure router to prioritize **Gemini** for general reasoning, profile parsing, and outreach drafting.
- Prioritize **Groq** for fast classification and lightweight extraction.
- Preserve Ollama (when running) and OpenRouter (free tier fallback).
- Bedrock remains `BLOCKED` (cloud credentials missing).

### Phase 2: Authentication UX
- Implement JWT Bearer token storage in `localStorage` + cookie for Next.js middleware / client.
- Create `/login` and `/signup` with loading states, inline error messages, and automatic redirect to `/dashboard` or `/onboarding`.
- Implement `useAuth()` hook providing `user`, `login()`, `signup()`, `logout()`.

### Phase 3: Onboarding & CV Understanding
- Build `/onboarding` flow:
  1. Drag-and-drop / file selector for PDF, DOCX, TXT.
  2. Upload progress bar sending multipart file to `/api/v1/profile/documents/upload`.
  3. Processing state calling `ProfileManager` with live Gemini parsing.
  4. Structured review card showing extracted skills, projects, publications, and quality score.
  5. Action button: "Proceed to Dashboard".

### Phase 4: Authenticated Dashboard
- Build `/dashboard`:
  - Profile Quality Score indicator (e.g., 0.91 / 1.00) with breakdown.
  - Quick action: "Discover Opportunities" with interactive query input.
  - Top Matches cards with overall score and match badges.
  - Active Action Items checklist.
  - Pending Outreach Approvals alert banner.

### Phase 5 & 6: Opportunity Radar & "Why TAYO?" Evidence Experience
- Build `/opportunities` with search, type filter, remote filter, and sorting.
- Build `/opportunities/[id]` match detail view:
  - Match Score meter (Overall, Research Fit, Skill Fit, Eligibility, Experience).
  - Grounded "Why Matched" rationale.
  - Two-column evidence grounding: Candidate Profile Evidence vs Opportunity Evidence Citations.
  - Verifiability status (`VERIFIED`, `PARTIALLY_VERIFIED`, `UNVERIFIED`).

### Phase 7 & 8: Gap Analysis & Action Plan
- Display Current Capability vs Required Capability.
- Concrete gap recommendations with priority badges (`HIGH`, `MEDIUM`, `LOW`).
- Sequential Action Plan steps with interactive checkboxes to toggle completion.

### Phase 9: Outreach Review & Human Approval Gate
- Build `/outreach` workspace:
  - Display drafts with status `DRAFTED`.
  - Subject and email body editor.
  - Citation list grounding every fact in the email body.
  - **Approval Modal**: Explicit confirmation prompt: *"You are approving this outreach draft. Note: External automated sending is permanently disabled (AUTO_SEND=false)."*
  - Approve & Reject actions calling `HumanApprovalGate.approve_draft()`.

### Phase 10: Transactional Notifications
- Resend transactional alerts for system notifications (e.g. "Match Found", "Approval Recorded").
- Outreach remains strictly non-automated.

---

## 4. Acceptance Criteria & Test Strategy

1. **Auth Test**: User signs up $\to$ JWT issued $\to$ `/me` retrieves identity $\to$ logout clears session.
2. **Onboarding Test**: Real CV uploaded $\to$ backend parses $\to$ profile persisted $\to$ quality score displayed.
3. **Discovery Test**: Live query executed $\to$ Tavily/Exa/OpenAlex index opportunities $\to$ candidates persisted.
4. **Match & Evidence Test**: Match calculated $\to$ dimensional scores displayed $\to$ citations clickable.
5. **Approval Test**: Unapproved draft blocked $\to$ user approves in UI $\to$ approval persisted $\to$ outreach not auto-sent.
6. **Code Quality**:
   - `ruff check app tests scripts`: 100% clean.
   - `mypy app`: 0 errors.
   - `pytest`: 100% passing.
   - `npm run build`: 0 errors.
   - `npx tsc --noEmit`: 0 errors.
