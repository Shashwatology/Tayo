"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Navbar } from "@/components/navigation/Navbar";
import { Button } from "@/components/ui/button";
import { useResearchSession } from "@/lib/use-research-session";
import {
  api,
  OpportunityDetailedResponse,
  MatchDetailResponse,
  GapItem,
  ActionPlanResponse,
  ActionPlanStep,
} from "@/lib/api";
import {
  ArrowLeft,
  ArrowRight,
  Sparkles,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  ListTodo,
  Mail,
  Loader2,
  Building,
  MapPin,
  Calendar,
  Globe,
  Quote,
  Flame,
} from "lucide-react";

export default function OpportunityDetailPage() {
  const { id } = useParams<{ id: string }>();
  return <OpportunityDetail key={id} oppId={id} />;
}

function OpportunityDetail({ oppId }: { oppId: string }) {
  const router = useRouter();
  const signedIn = useResearchSession();
  const [opp, setOpp] = useState<OpportunityDetailedResponse | null>(null);
  const [match, setMatch] = useState<MatchDetailResponse | null>(null);
  const [gaps, setGaps] = useState<GapItem[]>([]);
  const [actionPlan, setActionPlan] = useState<ActionPlanResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isMatching, setIsMatching] = useState(false);
  const [isDrafting, setIsDrafting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadData = async () => {
      if (!oppId || !signedIn) return;
      try {
        // 1. Fetch Opportunity Detail
        const oppData = await api.getOpportunity(oppId);
        setOpp(oppData);

        // 2. Try fetching existing match
        try {
          const matches = await api.listMatches();
          const existing = matches.find((m) => m.opportunity_id === Number(oppId));
          if (existing) {
            const matchDetail = await api.getMatchDetail(existing.id);
            setMatch(matchDetail);

            // Fetch gaps & action plan
            const gapList = await api.getMatchGaps(existing.id);
            setGaps(gapList);

            const plan = await api.getMatchActionPlan(existing.id);
            setActionPlan(plan);
          }
        } catch {
          // No match calculated yet
        }
      } catch (err) {
        setError(err instanceof Error && err.message ? err.message : "Failed to load opportunity details.");
      } finally {
        setIsLoading(false);
      }
    };
    void loadData();
  }, [oppId, signedIn]);

  const handleCalculateMatch = async () => {
    if (!oppId) return;
    setIsMatching(true);
    try {
      const matchDetail = await api.calculateMatch(Number(oppId));
      setMatch(matchDetail);

      const gapList = await api.getMatchGaps(matchDetail.id);
      setGaps(gapList);

      const plan = await api.getMatchActionPlan(matchDetail.id);
      setActionPlan(plan);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Failed to calculate fit score.");
    } finally {
      setIsMatching(false);
    }
  };

  const handleToggleStep = async (step: ActionPlanStep) => {
    if (!actionPlan) return;
    const newStatus = step.status === "COMPLETED" ? "PENDING" : "COMPLETED";
    try {
      const updated = await api.updateActionPlanStep(actionPlan.id, step.id, newStatus);
      setActionPlan(updated);
    } catch (err) {
      console.error("Step toggle failed:", err);
    }
  };

  const handleGenerateOutreach = async () => {
    if (!match) return;
    setIsDrafting(true);
    try {
      await api.generateOutreachDraft(match.id, "PROFESSIONAL_ACADEMIC");
      router.push(`/outreach?opportunity_id=${oppId}`);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Failed to generate outreach draft.");
      setIsDrafting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F8F7F3] flex flex-col justify-between">
        <Navbar />
        <div className="flex-1 flex items-center justify-center">
          <div className="flex items-center gap-3 text-xs text-[#666666]">
            <Loader2 className="w-4 h-4 animate-spin text-[#111111]" />
            Loading opportunity evidence...
          </div>
        </div>
      </div>
    );
  }

  if (error || !opp) {
    return (
      <div className="min-h-screen bg-[#F8F7F3] flex flex-col justify-between">
        <Navbar />
        <main className="flex-1 max-w-3xl mx-auto px-4 py-16 text-center">
          <AlertTriangle className="w-10 h-10 text-amber-600 mx-auto mb-3" />
          <h2 className="text-base font-bold text-[#111111]">Opportunity Not Found</h2>
          <p className="text-xs text-[#666666] mt-1 mb-4">{error || "Could not retrieve opportunity data."}</p>
          <Button asChild className="bg-[#111111] text-white text-xs">
            <Link href="/opportunities">Return to Opportunity Radar</Link>
          </Button>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F7F3] flex flex-col justify-between">
      <Navbar />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-8 space-y-8">
        {/* Breadcrumb Navigation */}
        <div className="flex items-center gap-2 text-xs text-[#666666]">
          <Link href="/opportunities" className="hover:text-[#111111] flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Radar
          </Link>
          <span>/</span>
          <span className="text-[#111111] font-medium truncate max-w-[300px]">
            {opp.title}
          </span>
        </div>

        {/* Opportunity Header Banner */}
        <div className="bg-white border border-[#E7E4DC] rounded-2xl p-6 sm:p-8 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#EFF6FF] text-[#2563EB]">
                {opp.institution || opp.institution_name || "Institution"}
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-[#111111]">
                {opp.title}
              </h1>
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#666666] pt-1">
                {opp.department && (
                  <span className="flex items-center gap-1">
                    <Building className="w-3.5 h-3.5 text-[#888888]" />
                    {opp.department}
                  </span>
                )}
                {opp.location_text && (
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#888888]" />
                    {opp.location_text}
                  </span>
                )}
                {opp.is_remote && (
                  <span className="flex items-center gap-1 text-emerald-600 font-medium">
                    <Globe className="w-3.5 h-3.5" />
                    Remote
                  </span>
                )}
                {opp.deadline && (
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#888888]" />
                    Deadline: {new Date(opp.deadline).toLocaleDateString()}
                  </span>
                )}
              </div>
            </div>

            {/* Match Score Display or Calculate CTA */}
            <div className="shrink-0 flex flex-col items-end gap-2">
              {match ? (
                <div className="text-right px-4 py-2.5 rounded-2xl bg-[#FCFBF8] border border-[#E7E4DC]">
                  <span className="text-3xl font-black text-[#111111]">
                    {Math.round(match.overall_score * 100)}%
                  </span>
                  <span className="block text-[10px] uppercase font-bold text-emerald-700">
                    Grounded Fit Score
                  </span>
                </div>
              ) : (
                <Button
                  onClick={handleCalculateMatch}
                  disabled={isMatching}
                  className="bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold h-10 px-4 rounded-xl gap-2 shadow-xs"
                >
                  {isMatching ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Analyzing Grounded Fit...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      Calculate Match with TAYO
                    </>
                  )}
                </Button>
              )}

              {opp.url && (
                <a
                  href={opp.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-[#666666] hover:text-[#111111] flex items-center gap-1"
                >
                  Official Page
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>

          {/* Opportunity Description */}
          {opp.description && (
            <div className="pt-4 border-t border-[#F0EDE6] text-xs text-[#555555] leading-relaxed">
              <h4 className="font-semibold text-[#111111] mb-1">Position Overview:</h4>
              <p className="line-clamp-4">{opp.description}</p>
            </div>
          )}
        </div>

        {/* SECTION 1: "WHY TAYO?" GROUNDED EVIDENCE EXPERIENCE */}
        {match && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-[#111111] flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-600" />
                  Why TAYO? Grounded Evidence Breakdown
                </h2>
                <p className="text-xs text-[#666666] mt-0.5">
                  Every score is rooted in verified citations from your profile and the opportunity posting.
                </p>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="px-2.5 py-1 rounded-lg bg-white border border-[#E7E4DC] text-[#444444]">
                  Skill Fit: <strong>{Math.round(match.fit_scores.skill_fit * 100)}%</strong>
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white border border-[#E7E4DC] text-[#444444]">
                  Research Fit: <strong>{Math.round(match.fit_scores.research_fit * 100)}%</strong>
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white border border-[#E7E4DC] text-[#444444]">
                  Eligibility: <strong>{Math.round(match.fit_scores.eligibility_fit * 100)}%</strong>
                </span>
              </div>
            </div>

            {/* Why Matched Narrative */}
            <div className="p-5 rounded-2xl bg-white border border-[#E7E4DC] shadow-xs">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#666666] mb-2">
                Executive Synthesis
              </h3>
              <p className="text-xs text-[#333333] leading-relaxed">
                {match.why_matched}
              </p>
            </div>

            {/* Grounded Citation Evidence Cards */}
            {match.evidence_citations && match.evidence_citations.length > 0 && (
              <div className="bg-white border border-[#E7E4DC] rounded-2xl p-6 shadow-xs space-y-4">
                <div className="flex items-center gap-2">
                  <Quote className="w-4 h-4 text-[#2563EB]" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#111111]">
                    Direct Citation Excerpts (Candidate vs Opportunity)
                  </h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {match.evidence_citations.map((cite, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-xl bg-[#FCFBF8] border border-[#E7E4DC] text-xs space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#111111] uppercase tracking-wider text-[10px]">
                          Attribute: {cite.attribute}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
                          {Math.round(cite.confidence * 100)}% Confidence
                        </span>
                      </div>

                      {cite.user_evidence && (
                        <div>
                          <span className="text-[10px] font-bold text-[#666666] uppercase">
                            Your Profile Citation:
                          </span>
                          <p className="text-xs text-[#222222] italic mt-0.5 bg-white p-2 rounded-lg border border-[#E7E4DC]">
                            &ldquo;{cite.user_evidence}&rdquo;
                          </p>
                        </div>
                      )}

                      {cite.opportunity_evidence && (
                        <div>
                          <span className="text-[10px] font-bold text-[#666666] uppercase">
                            Opportunity Posting Citation:
                          </span>
                          <p className="text-xs text-[#222222] italic mt-0.5 bg-white p-2 rounded-lg border border-[#E7E4DC]">
                            &ldquo;{cite.opportunity_evidence}&rdquo;
                          </p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* SECTION 2: GAP ANALYSIS */}
            <div className="bg-white border border-[#E7E4DC] rounded-2xl p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Flame className="w-4 h-4 text-amber-600" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#111111]">
                    Grounded Gap Analysis ({gaps.length})
                  </h3>
                </div>
                <span className="text-xs text-[#666666]">
                  Objective differences identified by GapAnalysisAgent
                </span>
              </div>

              {gaps.length > 0 ? (
                <div className="space-y-3">
                  {gaps.map((gap) => (
                    <div
                      key={gap.id}
                      className="p-4 rounded-xl bg-[#FCFBF8] border border-[#E7E4DC] text-xs space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[#111111]">
                            {gap.gap_type.replace(/_/g, " ")}: {gap.missing_element}
                          </span>
                        </div>
                        <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-md bg-amber-100 text-amber-900">
                          Priority: {gap.priority}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-[11px]">
                        <div className="bg-white p-2 rounded-lg border border-[#E7E4DC]">
                          <strong className="text-[#888888]">Current:</strong>{" "}
                          <span>{gap.current_capability || "Not documented in CV"}</span>
                        </div>
                        <div className="bg-white p-2 rounded-lg border border-[#E7E4DC]">
                          <strong className="text-[#888888]">Required:</strong>{" "}
                          <span>{gap.required_capability}</span>
                        </div>
                      </div>

                      <div className="pt-1 text-xs">
                        <strong className="text-[#111111]">Actionable Recommendation:</strong>{" "}
                        <span className="text-[#444444]">{gap.recommended_action}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-emerald-50 text-emerald-800 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>No critical gaps detected. Your profile aligns strongly with the position requirements.</span>
                </div>
              )}
            </div>

            {/* SECTION 3: ACTION PLAN ROADMAP */}
            {actionPlan && (
              <div className="bg-white border border-[#E7E4DC] rounded-2xl p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ListTodo className="w-4 h-4 text-[#2563EB]" />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#111111]">
                      Tailored Action Plan Roadmap ({actionPlan.completed_steps}/{actionPlan.total_steps} Completed)
                    </h3>
                  </div>
                  <span className="text-[11px] text-[#666666]">
                    Goal: {actionPlan.goal}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {actionPlan.steps.map((step) => {
                    const isDone = step.status === "COMPLETED";
                    return (
                      <div
                        key={step.id}
                        onClick={() => handleToggleStep(step)}
                        className={`p-3.5 rounded-xl border text-xs cursor-pointer transition-all flex items-start gap-3 ${
                          isDone
                            ? "bg-[#F8F7F3] border-[#E7E4DC] text-[#888888]"
                            : "bg-[#FCFBF8] border-[#E7E4DC] text-[#111111] hover:border-[#2563EB]"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isDone}
                          readOnly
                          className="mt-0.5 rounded text-[#2563EB] focus:ring-0 cursor-pointer"
                        />
                        <div className="flex-1">
                          <div className="flex items-center justify-between">
                            <span className={`font-bold ${isDone ? "line-through text-[#888888]" : "text-[#111111]"}`}>
                              Step {step.step_number}: {step.goal}
                            </span>
                            <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-black/5 text-[#555555]">
                              {step.priority}
                            </span>
                          </div>
                          {step.milestone && (
                            <p className="text-xs text-[#666666] mt-1">
                              {step.milestone}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* SECTION 4: OUTREACH DRAFT CTA */}
            <div className="p-6 rounded-2xl bg-[#111111] text-white flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-bold flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[#BFDBFE]" />
                  Generate Evidence-Backed Outreach Draft
                </h4>
                <p className="text-xs text-[#AAAAAA] mt-1">
                  Draft a personalized, academic communication with exact citations. Subject to your mandatory human approval.
                </p>
              </div>

              <Button
                onClick={handleGenerateOutreach}
                disabled={isDrafting}
                className="bg-white text-[#111111] hover:bg-[#F0EDE6] font-semibold text-xs h-10 px-5 rounded-xl shrink-0 gap-2"
              >
                {isDrafting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Synthesizing Draft...
                  </>
                ) : (
                  <>
                    Review Outreach Draft
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </Button>
            </div>
          </div>
        )}
      </main>

      <footer className="py-6 text-center text-xs text-[#888888]">
        TAYO V14.0 — Human Approval Gate Enforced • Strict Citation Provenance.
      </footer>
    </div>
  );
}
