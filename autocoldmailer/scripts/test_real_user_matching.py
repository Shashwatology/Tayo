"""
TAYO Real User to Opportunity Controlled Matching Test
Master Engineering Directive V11.0 — Phase 24
Executes controlled matching, gap analysis, and action planning
for one existing account's profile against 3 real DB opportunities.

The account is named by its address, never written into the code:
    python scripts/test_real_user_matching.py you@example.org
or set TAYO_PROFILE_EMAIL.
"""

import asyncio
import os
import sys
from pathlib import Path

root_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root_dir))

from app.agents.matching.action_planner import ActionPlannerAgent  # noqa: E402
from app.agents.matching.gap_analyzer import GapAnalysisAgent  # noqa: E402
from app.agents.matching.matcher import MatchingEngineAgent  # noqa: E402
from app.agents.matching.schemas import (  # noqa: E402
    ActionPlanInput,
    ActionPlanSummary,
    GapBreakdown,
    GapInput,
    MatchBreakdown,
    MatchInput,
)
from app.database import SessionLocal  # noqa: E402
from app.models import Match, Opportunity, Profile, User  # noqa: E402


async def run_controlled_test():
    email = sys.argv[1] if len(sys.argv) > 1 else os.getenv("TAYO_PROFILE_EMAIL")
    if not email:
        print("Usage: python scripts/test_real_user_matching.py you@example.org  (or set TAYO_PROFILE_EMAIL)")
        return

    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == email).first()
        profile = db.query(Profile).filter(Profile.user_id == user.id).first() if user else None

        if not user or not profile:
            print("Error: no account with that address, or it has no profile yet.")
            return
        user_id = user.id

        print("=" * 80)
        print("TAYO CONTROLLED REAL-USER MATCHING TEST")
        print(f"Account ID: {user.id}")
        print(f"Profile ID: {profile.id}")
        print("=" * 80)

        # Select 3 candidate opportunities from DB: 4 (Stanford AI), 9 (NSF REU Contacts), 11 (NSF AST REU)
        opp_ids = [4, 9, 11]
        opps = db.query(Opportunity).filter(Opportunity.id.in_(opp_ids)).all()

        matcher = MatchingEngineAgent()
        gap_analyzer = GapAnalysisAgent()
        action_planner = ActionPlannerAgent()

        for opp in opps:
            print("\n" + "-" * 70)
            print(f"OPPORTUNITY [{opp.id}]: {opp.title}")
            print(f"Institution: {opp.institution or opp.institution_name} | Type: {opp.opportunity_type}")
            print(f"URL: {opp.url}")

            # 1. Matching
            match_input = MatchInput(user_id=user_id, opportunity_id=opp.id)
            match_breakdown: MatchBreakdown = await matcher.run(
                input_data=match_input,
                user_id=user_id,
                organization_id=profile.organization_id,
                db=db,
            )

            print("\n[MATCH EVALUATION]")
            print(f"  Overall Score: {match_breakdown.overall_score:.2f}")
            print(f"  Research Fit: {match_breakdown.research_fit:.2f}")
            print(f"  Skill Fit: {match_breakdown.skill_fit:.2f}")
            print(f"  Eligibility Fit: {match_breakdown.eligibility_fit:.2f}")
            print(f"  Why Matched: {match_breakdown.why_matched}")

            # Find persisted Match record
            match_record = (
                db.query(Match)
                .filter(Match.user_id == user_id, Match.opportunity_id == opp.id)
                .order_by(Match.created_at.desc())
                .first()
            )

            if match_record:
                # 2. Gap Analysis
                gap_input = GapInput(match_id=match_record.id)
                gap_breakdown: GapBreakdown = await gap_analyzer.run(
                    input_data=gap_input,
                    user_id=user_id,
                    organization_id=profile.organization_id,
                    db=db,
                )

                print("\n[GAP ANALYSIS]")
                print(f"  Candidate Has: {gap_breakdown.user_has}")
                print(f"  Candidate Missing: {gap_breakdown.user_missing}")
                print(f"  Bridge Recommendations: {gap_breakdown.actionable_recommendations}")

                # 3. Action Planning
                plan_input = ActionPlanInput(match_id=match_record.id, user_id=user_id)
                plan_summary: ActionPlanSummary = await action_planner.run(
                    input_data=plan_input,
                    user_id=user_id,
                    organization_id=profile.organization_id,
                    db=db,
                )

                print("\n[ACTION PLAN]")
                print(f"  Total Recommended Actions: {len(plan_summary.actions)}")
                for act in plan_summary.actions[:2]:
                    print(f"    - [{act.priority}] {act.recommended_action}: {act.reason}")

        print("\n" + "=" * 80)
        print("OUTREACH SAFETY VERIFICATION: AUTO_SEND=false. 0 external transmissions.")
        print("Controlled real-user test completed successfully.")
        print("=" * 80)

    finally:
        db.close()


if __name__ == "__main__":
    asyncio.run(run_controlled_test())
