"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Navbar } from "@/components/navigation/Navbar";
import { Button } from "@/components/ui/button";
import { useResearchSession } from "@/lib/use-research-session";
import {
  api,
  OpportunityListItem,
  OpportunityListResponse,
  MatchSummaryItem,
} from "@/lib/api";
import {
  Compass,
  Search,
  MapPin,
  Calendar,
  Sparkles,
  ArrowRight,
  Loader2,
  Globe,
  RefreshCw,
} from "lucide-react";

export default function OpportunitiesPage() {
  const signedIn = useResearchSession();
  const [opportunities, setOpportunities] = useState<OpportunityListItem[]>([]);
  const [matches, setMatches] = useState<Record<number, MatchSummaryItem>>({});
  const [total, setTotal] = useState(0);
  const [request, setRequest] = useState({ page: 1, selectedType: "", remoteOnly: false, query: "" });
  const { page, selectedType, remoteOnly } = request;
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [discoveryQuery, setDiscoveryQuery] = useState("");
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [discoveryStatus, setDiscoveryStatus] = useState<string | null>(null);

  function refresh(changes: Partial<typeof request> = {}) {
    setIsLoading(true);
    setRequest(current => ({ ...current, query: searchQuery.trim(), ...changes }));
  }

  useEffect(() => {
    if (!signedIn) return;
    let active = true;
    const fetchOpportunities = async () => {
      try {
        if (request.query.length >= 2) {
          const searchRes = await api.searchOpportunities(request.query);
          if (!active) return;
          setOpportunities(searchRes.results);
          setTotal(searchRes.total);
        } else {
          const res: OpportunityListResponse = await api.listOpportunities({
            page,
            page_size: 15,
            opportunity_type: selectedType || undefined,
            is_remote: remoteOnly ? true : undefined,
          });
          if (!active) return;
          setOpportunities(res.opportunities);
          setTotal(res.total);
        }

        // Fetch user matches to associate fit scores
        try {
          const userMatches = await api.listMatches();
          const matchMap: Record<number, MatchSummaryItem> = {};
          userMatches.forEach((m) => {
            matchMap[m.opportunity_id] = m;
          });
          if (active) setMatches(matchMap);
        } catch {
          // Unauthenticated or no matches yet
        }
      } catch (err) {
        console.error("Failed to load opportunities:", err);
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void fetchOpportunities();
    return () => { active = false; };
  }, [signedIn, request, page, selectedType, remoteOnly]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    refresh({ page: 1 });
  };

  const handleInteractiveDiscovery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!discoveryQuery.trim()) return;

    setIsDiscovering(true);
    setDiscoveryStatus(null);
    try {
      const res = await api.discoverInteractive(discoveryQuery.trim(), 5);
      setDiscoveryStatus(
        `Discovery complete: ${res.discovered_count} extracted, ${res.new_opportunities_count} updated in radar.`
      );
      setDiscoveryQuery("");
      refresh();
    } catch (err) {
      setDiscoveryStatus(`Discovery failed: ${err instanceof Error ? err.message : "Request failed."}`);
    } finally {
      setIsDiscovering(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F7F3] flex flex-col justify-between">
      <Navbar />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#666666]">
                Radar Intelligence
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB]" />
              <span className="text-[11px] text-[#2563EB] font-medium">
                {total} Discovered Positions
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[#111111]">
              Opportunity Radar
            </h1>
            <p className="text-xs text-[#666666] mt-0.5">
              Verified academic labs, fellowship programs, and research attachments with citation provenance.
            </p>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => refresh()}
            className="text-xs border-[#E7E4DC] hover:bg-[#F8F7F3] gap-1.5 self-start md:self-auto"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh Radar
          </Button>
        </div>

        {/* Multi-Source Live Discovery Callout */}
        <div className="bg-white border border-[#E7E4DC] rounded-2xl p-5 shadow-xs">
          <div className="flex items-center gap-2 mb-2">
            <Sparkles className="w-4 h-4 text-[#2563EB]" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#111111]">
              Search Across External Providers (Tavily • Exa • OpenAlex • Firecrawl)
            </h2>
          </div>
          <form onSubmit={handleInteractiveDiscovery} className="flex gap-2">
            <input
              type="text"
              value={discoveryQuery}
              onChange={(e) => setDiscoveryQuery(e.target.value)}
              placeholder="e.g. Quantum Computing research internship at MIT or Oxford"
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
                  Discover New
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </Button>
          </form>
          {discoveryStatus && (
            <p className="text-xs text-[#2563EB] mt-2 font-medium">
              {discoveryStatus}
            </p>
          )}
        </div>

        {/* Filter & Search Bar */}
        <div className="flex flex-col sm:flex-row gap-3 bg-white border border-[#E7E4DC] rounded-2xl p-3 shadow-xs">
          <form onSubmit={handleSearchSubmit} className="flex-1 relative">
            <Search className="w-4 h-4 text-[#888888] absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by title, university, lab, or domain..."
              className="w-full pl-9 pr-4 py-1.5 text-xs bg-[#FCFBF8] border border-[#E7E4DC] rounded-xl text-[#111111] focus:outline-none focus:border-[#2563EB]"
            />
          </form>

          <div className="flex items-center gap-2">
            <select
              value={selectedType}
              onChange={(e) => {
                refresh({ selectedType: e.target.value, page: 1 });
              }}
              className="bg-[#FCFBF8] border border-[#E7E4DC] text-xs text-[#444444] rounded-xl px-3 py-1.5 focus:outline-none focus:border-[#2563EB]"
            >
              <option value="">All Types</option>
              <option value="RESEARCH_PROJECT">Research Project</option>
              <option value="LAB_ATTACHMENT">Lab Attachment</option>
              <option value="INTERNSHIP">Internship</option>
              <option value="FELLOWSHIP">Fellowship</option>
            </select>

            <button
              onClick={() => {
                refresh({ remoteOnly: !remoteOnly, page: 1 });
              }}
              className={`text-xs px-3 py-1.5 rounded-xl border transition-colors flex items-center gap-1.5 ${
                remoteOnly
                  ? "bg-[#111111] text-white border-[#111111]"
                  : "bg-[#FCFBF8] border-[#E7E4DC] text-[#444444] hover:bg-[#F0EDE6]"
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              Remote
            </button>
          </div>
        </div>

        {/* Opportunity Card Feed */}
        {isLoading ? (
          <div className="py-20 text-center">
            <Loader2 className="w-6 h-6 animate-spin text-[#111111] mx-auto mb-2" />
            <p className="text-xs text-[#666666]">Scanning opportunity records...</p>
          </div>
        ) : opportunities.length === 0 ? (
          <div className="bg-white border border-[#E7E4DC] rounded-2xl p-12 text-center">
            <Compass className="w-10 h-10 text-[#888888] mx-auto mb-3" />
            <h3 className="text-sm font-bold text-[#111111]">
              Nothing matched yet.
            </h3>
            <p className="text-xs text-[#666666] mt-1 mb-4">
              Try searching a broader query or trigger live discovery across our multi-source registry.
            </p>
            <Button
              size="sm"
              onClick={() => {
                setSearchQuery("");
                refresh({ page: 1, selectedType: "", remoteOnly: false, query: "" });
              }}
              className="text-xs bg-[#111111] text-white"
            >
              Reset Filters
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {opportunities.map((opp) => {
              const matchedInfo = matches[opp.id];
              return (
                <div
                  key={opp.id}
                  className="bg-white border border-[#E7E4DC] hover:border-[#2563EB]/50 transition-all rounded-2xl p-5 shadow-xs flex flex-col justify-between"
                >
                  <div>
                    {/* Top Meta */}
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#EFF6FF] text-[#2563EB] truncate max-w-[200px]">
                        {opp.institution || opp.institution_name || "Research Lab"}
                      </span>

                      {matchedInfo ? (
                        <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {Math.round(matchedInfo.overall_score * 100)}% Fit
                        </span>
                      ) : (
                        <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded-md bg-[#F8F7F3] text-[#666666]">
                          {opp.opportunity_type?.replace(/_/g, " ")}
                        </span>
                      )}
                    </div>

                    {/* Title */}
                    <h3 className="text-sm font-bold text-[#111111] line-clamp-2 hover:text-[#2563EB] transition-colors">
                      <Link href={`/opportunities/${opp.id}`}>{opp.title}</Link>
                    </h3>

                    {/* Location & Details */}
                    <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-[#666666]">
                      {opp.location_text && (
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-[#888888]" />
                          {opp.location_text}
                        </span>
                      )}
                      {opp.is_remote && (
                        <span className="flex items-center gap-1 text-emerald-600 font-medium">
                          <Globe className="w-3 h-3" />
                          Remote
                        </span>
                      )}
                      {opp.deadline && (
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-[#888888]" />
                          Deadline: {new Date(opp.deadline).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Card Bottom CTA */}
                  <div className="mt-5 pt-3 border-t border-[#F0EDE6] flex items-center justify-between">
                    <span className="text-[10px] text-[#888888]">
                      Verified Source • {opp.freshness || "CURRENT"}
                    </span>

                    <Button
                      size="sm"
                      asChild
                      className="h-8 px-3 text-xs bg-[#111111] text-white hover:bg-black rounded-xl gap-1.5"
                    >
                      <Link href={`/opportunities/${opp.id}`}>
                        {matchedInfo ? "View Grounded Match" : "Inspect & Match"}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination Bar */}
        {total > 15 && (
          <div className="flex items-center justify-center gap-2 pt-4">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => refresh({ page: Math.max(1, page - 1) })}
              className="text-xs border-[#E7E4DC]"
            >
              Previous
            </Button>
            <span className="text-xs text-[#666666] px-2">
              Page {page} of {Math.ceil(total / 15)}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= Math.ceil(total / 15)}
              onClick={() => refresh({ page: page + 1 })}
              className="text-xs border-[#E7E4DC]"
            >
              Next
            </Button>
          </div>
        )}
      </main>

      <footer className="py-6 text-center text-xs text-[#888888]">
        TAYO V14.0 — Grounded Evidence Pipeline • No demo data.
      </footer>
    </div>
  );
}
