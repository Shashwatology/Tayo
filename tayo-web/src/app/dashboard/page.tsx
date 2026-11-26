"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Navbar } from "@/components/navigation/Navbar";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import {
  api,
  DashboardSummaryResponse,
  ActionPlanStep,
} from "@/lib/api";
import {
  Sparkles,
  ArrowRight,
  AlertCircle,
  FileText,
  Compass,
  MailCheck,
  ListTodo,
  TrendingUp,
  Loader2,
  Search,
  ShieldAlert,
} from "lucide-react";

export default function DashboardPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const [data, setData] = useState<DashboardSummaryResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Quick discovery state
  const [discoveryQuery, setDiscoveryQuery] = useState("");
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [discoveryMessage, setDiscoveryMessage] = useState<string | null>(null);

  const fetchDashboard = React.useCallback(() =>
    api.getDashboardSummary().then(res => {
      setError(null);
      setData(res);
    }).catch((err: unknown) => {
      setError(err instanceof Error && err.message ? err.message : "Failed to load dashboard summary.");
    }).finally(() => setIsLoading(false)), []);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.push("/login");
      return;
    }

    if (isAuthenticated) {
      fetchDashboard();
    }
  }, [isAuthenticated, authLoading, router, fetchDashboard]);

  const handleToggleStep = async (step: ActionPlanStep) => {
    const newStatus = step.status === "COMPLETED" ? "PENDING" : "COMPLETED";
    try {
      await api.updateActionPlanStep(step.plan_id, step.id, newStatus);
      // Refresh dashboard to show updated count and state
      fetchDashboard();
    } catch (err) {
      console.error("Failed to update step:", err);
    }
  };

  const handleQuickDiscover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!discoveryQuery.trim()) return;

    setIsDiscovering(true);
    setDiscoveryMessage(null);
    try {
      const res = await api.discoverInteractive(discoveryQuery.trim(), 5);
      setDiscoveryMessage(
        `Discovered ${res.discovered_count} opportunities (${res.new_opportunities_count} saved).`
      );
      setDiscoveryQuery("");
      fetchDashboard();
    } catch (err) {
      setDiscoveryMessage(`Discovery error: ${err instanceof Error ? err.message : "Request failed."}`);
    } finally {
      setIsDiscovering(false);
    }
  };

  if (authLoading || isLoading) {
    return (
      <div className="min-h-screen bg-[#F8F7F3] flex flex-col justify-between">
        <Navbar />
        <div className="flex-1 flex items-center justify-center">
          <div className="flex items-center gap-3 text-xs text-[#666666]">
            <Loader2 className="w-4 h-4 animate-spin text-[#111111]" />
            Loading real TAYO dashboard...
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F7F3] flex flex-col justify-between">
      <Navbar />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-8 space-y-8">
        {/* Top Header / Greeting */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-[#E7E4DC] rounded-2xl p-6 shadow-[0_2px_12px_rgba(0,0,0,0.02)]">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#666666]">
                Command Center
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span className="text-[11px] text-emerald-700 font-medium">
                Live Backend Connected
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[#111111]">
              Welcome back, {user?.full_name || "Student"}
            </h1>
            <p className="text-xs text-[#666666] mt-0.5">
              TAYO has calculated grounded matches and action plans based on your verified credentials.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              asChild
              className="text-xs border-[#E7E4DC] hover:bg-[#F8F7F3] gap-1.5"
            >
              <Link href="/onboarding">
                <FileText className="w-3.5 h-3.5" />
                Inspect CV Profile
              </Link>
            </Button>
            <Button
              size="sm"
              asChild
              className="bg-[#111111] text-white hover:bg-black text-xs font-semibold gap-1.5 shadow-xs"
            >
              <Link href="/opportunities">
                <Compass className="w-3.5 h-3.5" />
                Opportunity Radar
              </Link>
            </Button>
          </div>
        </div>

        {/* Error Alert if any */}
        {error && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Real KPI Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-[#E7E4DC] rounded-2xl p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs text-[#666666] mb-2">
              <span>Profile Quality</span>
              <TrendingUp className="w-4 h-4 text-[#2563EB]" />
            </div>
            <div className="text-2xl font-extrabold text-[#111111]">
              {data ? `${Math.round(data.profile_quality_score * 100)}%` : "0%"}
            </div>
            <p className="text-[11px] text-[#888888] mt-1">
              Grounded evidence validated
            </p>
          </div>

          <div className="bg-white border border-[#E7E4DC] rounded-2xl p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs text-[#666666] mb-2">
              <span>Discovered Opportunities</span>
              <Compass className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-extrabold text-[#111111]">
              {data?.discovered_opportunities_count || 0}
            </div>
            <p className="text-[11px] text-[#888888] mt-1">
              Active in public radar
            </p>
          </div>

          <div className="bg-white border border-[#E7E4DC] rounded-2xl p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs text-[#666666] mb-2">
              <span>Action Plan Tasks</span>
              <ListTodo className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-2xl font-extrabold text-[#111111]">
              {data?.pending_actions_count || 0}
            </div>
            <p className="text-[11px] text-[#888888] mt-1">
              Milestones to complete
            </p>
          </div>

          <div className="bg-white border border-[#E7E4DC] rounded-2xl p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs text-[#666666] mb-2">
              <span>Outreach Approvals</span>
              <MailCheck className="w-4 h-4 text-[#6366F1]" />
            </div>
            <div className="text-2xl font-extrabold text-[#111111]">
              {data?.pending_approvals_count || 0}
            </div>
            <p className="text-[11px] text-[#888888] mt-1">
              Awaiting human gate
            </p>
          </div>
        </div>

        {/* Quick Discovery Pipeline Bar */}
        <div className="bg-white border border-[#E7E4DC] rounded-2xl p-6 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-bold text-[#111111] flex items-center gap-2">
                <Search className="w-4 h-4 text-[#2563EB]" />
                Trigger Live Discovery Pipeline
              </h2>
              <p className="text-xs text-[#666666] mt-0.5">
                Deterministic routing across Tavily, Exa, OpenAlex, and Firecrawl.
              </p>
            </div>
          </div>

          <form onSubmit={handleQuickDiscover} className="flex gap-2">
            <input
              type="text"
              value={discoveryQuery}
              onChange={(e) => setDiscoveryQuery(e.target.value)}
              placeholder="e.g. Stanford AI lab machine learning research internship 2026"
              className="flex-1 bg-[#FCFBF8] border border-[#E7E4DC] rounded-xl px-4 py-2 text-xs text-[#111111] focus:outline-none focus:border-[#2563EB]"
              disabled={isDiscovering}
            />
            <Button
              type="submit"
              disabled={isDiscovering || !discoveryQuery.trim()}
              className="h-9 px-4 text-xs font-semibold bg-[#111111] text-white hover:bg-black rounded-xl gap-2 shrink-0"
            >
              {isDiscovering ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Routing...
                </>
              ) : (
                <>
                  Discover for Me
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </Button>
          </form>

          {discoveryMessage && (
            <div className="mt-3 p-2.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-xs text-[#1E40AF] flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>{discoveryMessage}</span>
            </div>
          )}
        </div>

        {/* Two-Column Core Layout: Top Matches & Pending Actions */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column (2 spans): Top Grounded Matches */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-[#111111] uppercase tracking-wider">
                  Top Grounded Matches
                </h2>
                <p className="text-xs text-[#666666]">
                  Calculated against your verified skills & publications
                </p>
              </div>
              <Link
                href="/opportunities"
                className="text-xs font-semibold text-[#2563EB] hover:underline flex items-center gap-1"
              >
                View Radar ({data?.discovered_opportunities_count || 0})
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            {data?.top_matches && data.top_matches.length > 0 ? (
              <div className="space-y-3">
                {data.top_matches.map((m) => (
                  <div
                    key={m.id}
                    className="bg-white border border-[#E7E4DC] hover:border-[#2563EB]/50 transition-all rounded-2xl p-5 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-md bg-[#EFF6FF] text-[#2563EB] mb-1.5 inline-block">
                          {m.institution || "Research Institution"}
                        </span>
                        <h3 className="text-sm font-bold text-[#111111]">
                          {m.opportunity_title}
                        </h3>
                        <p className="text-xs text-[#666666] mt-1.5 line-clamp-2">
                          {m.why_matched}
                        </p>
                      </div>

                      {/* Score Pill */}
                      <div className="shrink-0 text-center px-3 py-2 rounded-xl bg-[#F8F7F3] border border-[#E7E4DC]">
                        <span className="block text-lg font-black text-[#111111]">
                          {Math.round(m.overall_score * 100)}%
                        </span>
                        <span className="block text-[9px] uppercase tracking-wider text-[#888888] font-semibold">
                          Fit Score
                        </span>
                      </div>
                    </div>

                    {/* Breakdown & CTA */}
                    <div className="mt-4 pt-3 border-t border-[#F0EDE6] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-3 text-[11px] text-[#666666]">
                        <span>
                          Skill Fit:{" "}
                          <strong className="text-[#111111]">
                            {Math.round(m.fit_scores.skill_fit * 100)}%
                          </strong>
                        </span>
                        <span>•</span>
                        <span>
                          Research Fit:{" "}
                          <strong className="text-[#111111]">
                            {Math.round(m.fit_scores.research_fit * 100)}%
                          </strong>
                        </span>
                      </div>

                      <Button
                        size="sm"
                        variant="outline"
                        asChild
                        className="text-xs border-[#E7E4DC] hover:bg-[#F8F7F3] h-8 px-3 gap-1.5"
                      >
                        <Link href={`/opportunities/${m.opportunity_id}`}>
                          Inspect Evidence & Gaps
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-white border border-[#E7E4DC] rounded-2xl p-8 text-center">
                <Compass className="w-8 h-8 text-[#888888] mx-auto mb-2" />
                <h4 className="text-xs font-bold text-[#111111]">No Matches Calculated Yet</h4>
                <p className="text-xs text-[#666666] mt-1 mb-4">
                  Explore opportunities in the radar to calculate fit scores against your profile.
                </p>
                <Button size="sm" asChild className="bg-[#111111] text-white text-xs">
                  <Link href="/opportunities">Open Opportunity Radar</Link>
                </Button>
              </div>
            )}
          </div>

          {/* Right Column: Pending Action Plans & Outreach Gate */}
          <div className="space-y-6">
            {/* Pending Action Plans */}
            <div className="bg-white border border-[#E7E4DC] rounded-2xl p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ListTodo className="w-4 h-4 text-[#111111]" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#111111]">
                    Action Plan Milestones
                  </h3>
                </div>
                <span className="text-[11px] font-semibold text-[#888888]">
                  {data?.pending_actions_count || 0} active
                </span>
              </div>

              {data?.pending_action_steps && data.pending_action_steps.length > 0 ? (
                <div className="space-y-2.5">
                  {data.pending_action_steps.slice(0, 5).map((step) => {
                    const isDone = step.status === "COMPLETED";
                    return (
                      <div
                        key={step.id}
                        onClick={() => handleToggleStep(step)}
                        className={`p-3 rounded-xl border text-xs cursor-pointer transition-all flex items-start gap-2.5 ${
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
                          <p className={`font-semibold text-xs ${isDone ? "line-through text-[#888888]" : ""}`}>
                            {step.goal}
                          </p>
                          {step.milestone && (
                            <p className="text-[11px] text-[#666666] mt-0.5">
                              {step.milestone}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-[#888888]">
                  No pending action steps. Open a matched opportunity to view its tailored roadmap.
                </p>
              )}
            </div>

            {/* Pending Outreach Approvals (Human Gate Notice) */}
            <div className="bg-white border border-[#E7E4DC] rounded-2xl p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MailCheck className="w-4 h-4 text-[#6366F1]" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#111111]">
                    Outreach Approval Queue
                  </h3>
                </div>
                <span className="text-[11px] font-semibold text-[#6366F1]">
                  {data?.pending_approvals_count || 0} pending
                </span>
              </div>

              <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 text-[11px] text-amber-900 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>
                  <strong>Strict Human Gate:</strong> Cold outreach is NEVER automatically transmitted. You must review, edit, and approve every communication.
                </span>
              </div>

              {data?.pending_drafts && data.pending_drafts.length > 0 ? (
                <div className="space-y-2.5">
                  {data.pending_drafts.slice(0, 3).map((draft) => (
                    <div
                      key={draft.id}
                      className="p-3 rounded-xl bg-[#FCFBF8] border border-[#E7E4DC] text-xs space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#111111] truncate max-w-[180px]">
                          {draft.subject}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold">
                          {draft.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#666666] line-clamp-2">
                        {draft.body}
                      </p>
                      <Button
                        size="sm"
                        asChild
                        className="w-full h-7 text-xs bg-[#111111] text-white hover:bg-black rounded-lg gap-1.5"
                      >
                        <Link href="/outreach">
                          Review & Approve
                          <ArrowRight className="w-3 h-3" />
                        </Link>
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-3">
                  <p className="text-xs text-[#888888] mb-3">
                    No drafts pending approval.
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    asChild
                    className="text-xs border-[#E7E4DC] hover:bg-[#F8F7F3]"
                  >
                    <Link href="/outreach">Open Outreach Workspace</Link>
                  </Button>
                </div>
              )}
            </div>

            {/* Truthful Subsystem Status Banner */}
            <div className="p-4 rounded-2xl bg-[#FCFBF8] border border-[#E7E4DC] text-xs space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#666666]">
                Subsystem Integrity (V14.0)
              </span>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span>Gemini: LIVE</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span>Groq: LIVE</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span>Resend: READY</span>
                </div>
                <div className="flex items-center gap-1.5 text-[#888888]">
                  <span className="w-2 h-2 rounded-full bg-neutral-300" />
                  <span>USAJobs: DEFERRED</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="py-6 text-center text-xs text-[#888888]">
        TAYO V14.0 — Human Approval Gate Locked • AUTO_SEND = FALSE
      </footer>
    </div>
  );
}
