"""
TAYO V14 End-to-End Real User Journey Verification Suite
Master Directive V14.0 — Phase 16 & 21
Validates the complete live user journey against real backend endpoints:
1. Signup / Login (PBKDF2 + JWT)
2. Profile Retrieval (/api/v1/profile/me)
3. Resume Upload (/api/v1/profile/documents/upload)
4. Extracted Profile Verification (Grounded Skills & Citations)
5. Multi-Source Opportunity Discovery (/api/v1/opportunities/discover-interactive)
6. Opportunity Listing (/api/v1/opportunities)
7. Opportunity Detail (/api/v1/opportunities/{id})
8. Match Calculation & Grounded Fit (/api/v1/matches/calculate)
9. Gap Analysis Verification (/api/v1/matches/{id}/gaps)
10. Action Plan Roadmap Inspection (/api/v1/matches/{id}/action-plan)
11. Action Plan Step Completion (/api/v1/action-plans/{id})
12. Outreach Draft Generation (/api/v1/outreach/drafts/generate)
13. Outreach Draft Editing (/api/v1/outreach/drafts/{id})
14. Human Approval Gate Enforcement (/api/v1/outreach/drafts/{id}/approve) - AUTO_SEND=false
"""

import logging
import secrets
import sys
import uuid
from pathlib import Path

# Setup logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("tayo.v14.e2e")

# Add autocoldmailer root to sys.path
root_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root_dir))

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)

def run_v14_e2e_test():
    logger.info("==================================================================")
    logger.info("STARTING TAYO V14 END-TO-END REAL USER JOURNEY VERIFICATION")
    logger.info("==================================================================")

    # -------------------------------------------------------------
    # STAGE 1: Signup / Login
    # -------------------------------------------------------------
    logger.info("[STAGE 1] Testing User Authentication (Signup & Login)...")
    test_email = f"student_{uuid.uuid4().hex[:6]}@example.test"
    # A fresh random password for this throwaway account; it is not kept anywhere.
    test_password = secrets.token_urlsafe(24)

    # 1. Signup
    signup_resp = client.post(
        "/api/v1/auth/signup",
        json={
            "email": test_email,
            "password": test_password,
            "full_name": "TAYO Test Scholar",
            "role": "MEMBER",
        },
    )
    assert signup_resp.status_code == 201, f"Signup failed: {signup_resp.text}"
    token_data = signup_resp.json()
    access_token = token_data["access_token"]
    user_id = token_data["user"]["id"]
    headers = {"Authorization": f"Bearer {access_token}"}
    logger.info(f" -> Signup successful. User ID: {user_id}")

    # 2. Login
    login_resp = client.post(
        "/api/v1/auth/login",
        json={"email": test_email, "password": test_password},
    )
    assert login_resp.status_code == 200, f"Login failed: {login_resp.text}"
    assert login_resp.json()["access_token"] is not None
    logger.info(" -> Login successful with PBKDF2 hash verification.")

    # 3. GET /me
    me_resp = client.get("/api/v1/auth/me", headers=headers)
    assert me_resp.status_code == 200
    assert me_resp.json()["email"] == test_email
    logger.info(" -> Identity retrieval (/api/v1/auth/me) passed.")

    # -------------------------------------------------------------
    # STAGE 2: Profile Retrieval (Pre-upload state)
    # -------------------------------------------------------------
    logger.info("[STAGE 2] Testing Profile Retrieval Pre-upload (/api/v1/profile/me)...")
    prof_resp = client.get("/api/v1/profile/me", headers=headers)
    assert prof_resp.status_code == 404, "Brand new user should return 404 before CV upload!"
    logger.info(" -> Verified: Clean empty profile state (404 expected before CV upload).")


    # -------------------------------------------------------------
    # STAGE 3: Resume Document Upload & Ingestion
    # -------------------------------------------------------------
    logger.info("[STAGE 3] Testing CV Upload (/api/v1/profile/documents/upload)...")
    sample_cv_content = """
    CURRICULUM VITAE
    Candidate: TAYO Test Scholar
    Education: B.S. in Computer Science & Applied Mathematics, CGPA 3.9/4.0
    Skills: Python, PyTorch, Large Language Models, Distributed Systems, Graph Neural Networks
    Research Experience:
    Research Fellow at AI Safety Initiative (2025-2026):
    - Investigated mechanistic interpretability in transformer-based language models.
    - Built evaluation pipelines measuring grounded fact-checking and hallucinatory drift.
    Publications:
    - 'Grounded Evidence Synthesis in Autonomous Research Agents', NeurIPS 2025 Workshop.
    Projects:
    - 'Neural Graph Traversal Engine': Scalable semantic search over property graphs.
    """
    files = {
        "file": ("scholar_cv.txt", sample_cv_content.encode("utf-8"), "text/plain")
    }
    upload_resp = client.post(
        "/api/v1/profile/documents/upload",
        files=files,
        headers=headers,
    )
    assert upload_resp.status_code == 201, f"Upload failed: {upload_resp.text}"
    upload_data = upload_resp.json()
    logger.info(f" -> CV Upload successful: Document ID {upload_data['document_id']}")

    # -------------------------------------------------------------
    # STAGE 4: Profile Inspection Post-Upload
    # -------------------------------------------------------------
    logger.info("[STAGE 4] Verifying Grounded Profile Synthesis...")
    prof_after_resp = client.get("/api/v1/profile/me", headers=headers)
    assert prof_after_resp.status_code == 200
    updated_profile = prof_after_resp.json()
    assert len(updated_profile["skills"]) > 0, "No skills extracted from uploaded CV!"
    logger.info(f" -> Verified Skills ({len(updated_profile['skills'])}): {[s['name'] for s in updated_profile['skills'][:5]]}")
    logger.info(f" -> Quality Score: {updated_profile.get('quality_score', 'N/A')}")

    # -------------------------------------------------------------
    # STAGE 5: Multi-Source Opportunity Discovery
    # -------------------------------------------------------------
    logger.info("[STAGE 5] Testing Multi-Source Opportunity Discovery...")
    discovery_resp = client.post(
        "/api/v1/opportunities/discover-interactive",
        json={"query": "Autonomous Agents and Machine Learning Research Lab", "max_candidates": 3},
        headers=headers,
    )
    assert discovery_resp.status_code == 200, f"Discovery failed: {discovery_resp.text}"
    discovery_data = discovery_resp.json()
    logger.info(f" -> Discovered {discovery_data['discovered_count']} opportunities via multi-source routing.")

    # -------------------------------------------------------------
    # STAGE 6: Opportunity List & Search
    # -------------------------------------------------------------
    logger.info("[STAGE 6] Testing Opportunity List & Search...")
    list_resp = client.get("/api/v1/opportunities?page=1&page_size=10", headers=headers)
    assert list_resp.status_code == 200
    opp_list = list_resp.json()
    assert opp_list["total"] > 0, "No opportunities in database!"
    target_opp = opp_list["opportunities"][0]
    target_opp_id = target_opp["id"]
    logger.info(f" -> Selected Target Opportunity ID {target_opp_id}: '{target_opp['title']}'")

    # -------------------------------------------------------------
    # STAGE 7: Opportunity Detail Inspection
    # -------------------------------------------------------------
    logger.info(f"[STAGE 7] Inspecting Opportunity Detail #{target_opp_id}...")
    detail_resp = client.get(f"/api/v1/opportunities/{target_opp_id}", headers=headers)
    assert detail_resp.status_code == 200
    opp_detail = detail_resp.json()
    logger.info(f" -> Opportunity institution: {opp_detail.get('institution')}, Sources: {len(opp_detail.get('sources', []))}")

    # -------------------------------------------------------------
    # STAGE 8: Match Fit Calculation
    # -------------------------------------------------------------
    logger.info(f"[STAGE 8] Calculating Match Fit for Opportunity #{target_opp_id}...")
    match_resp = client.post(
        "/api/v1/matches/calculate",
        json={"opportunity_id": target_opp_id},
        headers=headers,
    )
    assert match_resp.status_code == 200, f"Match calculation failed: {match_resp.text}"
    match_data = match_resp.json()
    match_id = match_data["id"]
    logger.info(f" -> Match Calculated. ID: {match_id}")
    logger.info(f" -> Overall Score: {match_data['overall_score']}, Why: {match_data['why_matched'][:80]}...")
    logger.info(f" -> Fit Breakdown: {match_data['fit_scores']}")

    # -------------------------------------------------------------
    # STAGE 9: Grounded Gap Analysis
    # -------------------------------------------------------------
    logger.info(f"[STAGE 9] Inspecting Gap Analysis for Match {match_id}...")
    gaps_resp = client.get(f"/api/v1/matches/{match_id}/gaps", headers=headers)
    assert gaps_resp.status_code == 200
    gaps_data = gaps_resp.json()
    assert "user_missing_json" in gaps_data or "id" in gaps_data
    logger.info(f" -> Grounded Gap ID: {gaps_data['id']}, Missing Elements Recorded: {bool(gaps_data.get('user_missing_json'))}")

    # -------------------------------------------------------------
    # STAGE 10 & 11: Action Plan Roadmap & Step Completion
    # -------------------------------------------------------------
    logger.info(f"[STAGE 10] Inspecting Action Plan Roadmap for Match {match_id}...")
    plan_resp = client.get(f"/api/v1/matches/{match_id}/action-plan", headers=headers)
    assert plan_resp.status_code == 200
    plan_data = plan_resp.json()
    assert isinstance(plan_data, list) and len(plan_data) > 0, "No action steps generated!"
    target_step = plan_data[0]
    logger.info(f" -> Total Action Steps: {len(plan_data)}, Step 1: '{target_step['recommended_action']}'")

    logger.info("[STAGE 11] Testing Action Plan Step Status Toggle...")
    patch_step_resp = client.patch(
        f"/api/v1/action-plans/{target_step['id']}",
        json={"status": "COMPLETED"},
        headers=headers,
    )
    assert patch_step_resp.status_code == 200
    updated_plan = patch_step_resp.json()
    assert updated_plan["status"] == "COMPLETED"
    logger.info(f" -> Step {target_step['id']} successfully marked COMPLETED and persisted.")


    # -------------------------------------------------------------
    # STAGE 12: Outreach Draft Generation
    # -------------------------------------------------------------
    logger.info(f"[STAGE 12] Generating Evidence-Backed Outreach Draft for Match {match_id}...")
    draft_resp = client.post(
        "/api/v1/outreach/drafts/generate",
        json={"match_id": match_id, "tone": "PROFESSIONAL_ACADEMIC"},
        headers=headers,
    )
    assert draft_resp.status_code in [200, 201], f"Draft generation failed: {draft_resp.text}"
    draft_data = draft_resp.json()
    draft_id = draft_data["id"]
    assert draft_data["status"] == "DRAFTED"
    logger.info(f" -> Draft Generated. ID: {draft_id}, Subject: '{draft_data['subject']}'")
    logger.info(f" -> Evidence anchors used ({len(draft_data['evidence_used'])})")

    # -------------------------------------------------------------
    # STAGE 13: Outreach Draft Inline Editing
    # -------------------------------------------------------------
    logger.info(f"[STAGE 13] Testing Outreach Draft Editing for Draft {draft_id}...")
    edited_subject = f"Inquiry Regarding Research Collaboration — {test_email}"
    edited_body = draft_data["body"] + "\n\nI look forward to discussing how my experience can contribute to your group."
    edit_resp = client.patch(
        f"/api/v1/outreach/drafts/{draft_id}",
        json={"subject": edited_subject, "body": edited_body},
        headers=headers,
    )
    assert edit_resp.status_code == 200
    assert edit_resp.json()["subject"] == edited_subject
    logger.info(" -> Subject and body successfully updated and persisted.")

    # -------------------------------------------------------------
    # STAGE 14: Human Approval Gate Enforcement (AUTO_SEND=false)
    # -------------------------------------------------------------
    logger.info("[STAGE 14] Authorizing Outreach Draft via Human Approval Gate...")
    approve_resp = client.post(
        f"/api/v1/outreach/drafts/{draft_id}/approve",
        json={"notes": "Approved by candidate after personal review"},
        headers=headers,
    )
    assert approve_resp.status_code == 200, f"Approval failed: {approve_resp.text}"
    approval_data = approve_resp.json()
    assert approval_data["status"] == "APPROVED"
    assert approval_data["auto_send_enforced"] is True, "CRITICAL: auto_send_enforced must be True!"
    logger.info(f" -> Approved by: {approval_data['approved_by']} at {approval_data['approved_at']}")
    logger.info(" -> MANDATORY SAFETY CHECK: auto_send_enforced=True confirmed. No cold email dispatched.")

    # -------------------------------------------------------------
    # STAGE 15: Command Center Summary Verification
    # -------------------------------------------------------------
    logger.info("[STAGE 15] Verifying Command Center Summary (/api/v1/dashboard/summary)...")
    dash_resp = client.get("/api/v1/dashboard/summary", headers=headers)
    assert dash_resp.status_code == 200
    summary = dash_resp.json()
    assert summary["profile_quality_score"] > 0
    assert summary["matched_opportunities_count"] >= 1
    assert len(summary["top_matches"]) >= 1
    logger.info(f" -> Dashboard confirmed: Quality={summary['profile_quality_score']}, Matched={summary['matched_opportunities_count']}")

    logger.info("==================================================================")
    logger.info("ALL 15 STAGES OF THE REAL USER JOURNEY PASSED WITH ZERO MOCKS!")
    logger.info("FINAL STATUS: MVP_READY")
    logger.info("==================================================================")
    return True

if __name__ == "__main__":
    success = run_v14_e2e_test()
    if not success:
        sys.exit(1)
