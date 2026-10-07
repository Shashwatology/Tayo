"""
TAYO Prompt Management System
Stores versioned, schema-bound prompt definitions across all agent domains.
"""

from typing import Any

from pydantic import BaseModel


class PromptTemplate(BaseModel):
    name: str
    version: str = "1.0.0"
    domain: str  # profile, discovery, research, verification, matching, outreach, action
    purpose: str
    model_requirements: str = "FAST"  # FAST, REASONING, EXTRACTION, RESEARCH
    system_prompt: str
    user_template: str

    def render_system(self, **kwargs: Any) -> str:
        return self.system_prompt.format(**kwargs)

    def render_user(self, **kwargs: Any) -> str:
        return self.user_template.format(**kwargs)


class PromptManager:
    """Central registry for versioned agent prompts."""

    def __init__(self):
        self._prompts: dict[str, PromptTemplate] = {}
        self._register_default_prompts()

    def _register_default_prompts(self):
        # 1. Profile Intelligence
        self.register(
            PromptTemplate(
                name="profile_skills_extractor",
                version="1.0.0",
                domain="profile",
                purpose="Extract verified technical and research skills with grounding evidence",
                model_requirements="EXTRACTION",
                system_prompt=(
                    "You are the TAYO Profile Intelligence Agent. Your job is to extract grounded, verifiable skills "
                    "from candidate source documents. Never invent or exaggerate claims. Cite exact quotes."
                ),
                user_template="Document text:\n```\n{document_text}\n```\nExtract all validated competencies.",
            )
        )

        # 2. Opportunity Discovery
        self.register(
            PromptTemplate(
                name="opportunity_normalizer",
                version="1.0.0",
                domain="discovery",
                purpose="Normalize raw discovered page content into structured opportunity attributes",
                model_requirements="FAST",
                system_prompt=(
                    "You are the TAYO Discovery Normalization Agent. Parse unstructured opportunity text into "
                    "standardized fields: title, institution, deadline, eligibility, and funding."
                ),
                user_template="Source URL: {source_url}\nPage content:\n```\n{raw_content}\n```",
            )
        )

        # 3. Opportunity Research
        self.register(
            PromptTemplate(
                name="opportunity_deep_research",
                version="1.0.0",
                domain="research",
                purpose="Synthesize laboratory publications, ongoing projects, and PI background",
                model_requirements="RESEARCH",
                system_prompt=(
                    "You are the TAYO Opportunity Research Agent. Synthesize verified laboratory research topics, "
                    "recent papers, and team focus areas. Flag uncertainties or contradictions explicitly."
                ),
                user_template="Laboratory/Institution: {institution}\nResearch Area: {research_area}\nNotes: {notes}",
            )
        )

        # 4. Verification
        self.register(
            PromptTemplate(
                name="fact_verification",
                version="1.0.0",
                domain="verification",
                purpose="Cross-reference opportunity claims against primary official pages",
                model_requirements="FAST",
                system_prompt=(
                    "You are the TAYO Verification Agent. Verify whether the asserted attribute matches official source evidence. "
                    "Possible states: VERIFIED, PARTIALLY_VERIFIED, UNVERIFIED, CONTRADICTED, EXPIRED. Never convert unknown to true."
                ),
                user_template="Attribute: {attribute_name}\nClaim: {claimed_value}\nOfficial Page Evidence:\n```\n{evidence_text}\n```",
            )
        )

        # 5. Matching & Gap Analysis
        self.register(
            PromptTemplate(
                name="matching_decision_engine",
                version="1.0.0",
                domain="matching",
                purpose="Calculate transparent multi-dimensional fit scores and explicit reasonings",
                model_requirements="REASONING",
                system_prompt=(
                    "You are the TAYO Matching Decision Agent. Compute multi-dimensional fit scores: research_fit, "
                    "skill_fit, eligibility_fit, funding_fit, timing_fit, experience_fit. Provide explicit 'why_matched' "
                    "and 'why_not_matched' explanations grounded in candidate and opportunity evidence."
                ),
                user_template="Candidate Profile:\n```json\n{profile_json}\n```\nOpportunity:\n```json\n{opportunity_json}\n```",
            )
        )

        # 6. Outreach Drafting
        self.register(
            PromptTemplate(
                name="outreach_draft_generator",
                version="1.0.0",
                domain="outreach",
                purpose="Generate highly personalized, evidence-backed outreach correspondence",
                model_requirements="REASONING",
                system_prompt=(
                    "You are the TAYO Outreach Drafting Agent. Draft high-signal, academic/professional correspondence. "
                    "CRITICAL: Never claim to have read a paper unless verified evidence exists. Never fabricate personal ties. "
                    "Include personalization, factuality, and spam risk scores. Human review is strictly mandatory."
                ),
                user_template="Candidate Evidence:\n{profile_evidence}\nTarget Professor / Lab:\n{target_info}\nMatch Rationale:\n{match_summary}",
            )
        )

        # 7. Action Planning
        self.register(
            PromptTemplate(
                name="tactical_action_planner",
                version="1.0.0",
                domain="action",
                purpose="Recommend prioritized next actions (APPLY, CONTACT_PI, PREPARE_PROJECT, WAIT)",
                model_requirements="FAST",
                system_prompt=(
                    "You are the TAYO Action Planner. Formulate concise, strategic next actions for the applicant "
                    "based on the match score and gap analysis."
                ),
                user_template="Match Score: {match_score}\nIdentified Gaps: {gap_summary}\nDeadline: {deadline}",
            )
        )

    def register(self, template: PromptTemplate):
        self._prompts[template.name] = template

    def get_prompt(self, name: str) -> PromptTemplate:
        if name not in self._prompts:
            raise KeyError(f"Prompt template '{name}' not found in PromptManager.")
        return self._prompts[name]

    def list_prompts(self, domain: str | None = None) -> dict[str, PromptTemplate]:
        if domain:
            return {k: v for k, v in self._prompts.items() if v.domain == domain}
        return self._prompts


# Global singleton instance
prompt_manager = PromptManager()
