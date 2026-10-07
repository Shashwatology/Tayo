"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BeaconDot } from "@/components/motion/MotionPrimitives";
import { cn } from "@/lib/utils";

interface OpportunityData {
  id: string;
  role: string;
  institution: string;
  lab: string;
  location: string;
  matchScore: string;
  stipend: string;
  deadline: string;
  reasons: {
    researchOverlap: string;
    skillOverlap: string;
    eligibility: string;
    goalAlignment: string;
  };
  missingRequirement: string;
  nextAction: string;
}

export function HeroProductVisual() {
  const [selectedId, setSelectedId] = useState<string>("epfl");

  const opportunities: OpportunityData[] = [
    {
      id: "epfl",
      role: "Visiting Research Scholar",
      institution: "EPFL",
      lab: "Visual Intelligence & Learning Lab (VILAB)",
      location: "Lausanne, Switzerland",
      matchScore: "98%",
      stipend: "CHF 2,400/mo (Funded)",
      deadline: "14 days left",
      reasons: {
        researchOverlap: "Direct citation overlap with Prof. Dupont's 2025 ICCV paper on sparse voxel radiance fields.",
        skillOverlap: "Your OSS fast-splat repository matches required CUDA rasterization & PyTorch optimization.",
        eligibility: "Meets full-time student status, visa sponsorship verified, Summer 2026 duration verified.",
        goalAlignment: "Aligns with your stated intent to pursue top-tier doctoral research in 3D computer vision.",
      },
      missingRequirement: "1 faculty recommendation letter required before formal interview stage.",
      nextAction: "Generate Tailored Research Outreach Brief",
    },
    {
      id: "mpi",
      role: "Summer Research Fellow",
      institution: "Max Planck Institute",
      lab: "Geometric Deep Learning Group",
      location: "Saarbrücken, Germany",
      matchScore: "95%",
      stipend: "€1,950/mo (Funded)",
      deadline: "21 days left",
      reasons: {
        researchOverlap: "Active call for equivariant neural architectures aligns with your geometric DL preprints.",
        skillOverlap: "Proficiency in JAX / PyTorch geometric graph libraries validated from commit history.",
        eligibility: "Open to international candidates; English working proficiency satisfied.",
        goalAlignment: "Provides direct mentorship under senior MPI directors.",
      },
      missingRequirement: "Undergraduate transcript upload required in application portal.",
      nextAction: "Review Prerequisite Checklist & Draft Statement",
    },
    {
      id: "iitb",
      role: "Graduate Research Intern",
      institution: "IIT Bombay",
      lab: "Department of Computer Science & Engineering",
      location: "Mumbai, India",
      matchScore: "93%",
      stipend: "Funded Research Grant",
      deadline: "28 days left",
      reasons: {
        researchOverlap: "Urban spatial modeling project directly utilizes your graph neural network codebase.",
        skillOverlap: "Spatial data indexing and distributed training experience confirmed.",
        eligibility: "Prior publication record satisfies project investigator benchmark.",
        goalAlignment: "Offers potential co-authorship for upcoming top-tier conference submission.",
      },
      missingRequirement: "Statement of purpose draft pending final student review.",
      nextAction: "Finalize Research Intent Summary",
    },
  ];

  const activeOpp = opportunities.find((o) => o.id === selectedId) || opportunities[0];

  return (
    <div className="w-full max-w-[1140px] mx-auto pt-4 pb-2">
      {/* Realistic Software Workspace Container */}
      <div className="rounded-2xl sm:rounded-3xl bg-white border border-[#E7E4DC] shadow-[0_16px_48px_-12px_rgba(17,17,17,0.06),0_1px_2px_rgba(17,17,17,0.03)] overflow-hidden text-left">
        {/* Workspace Title Bar */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 border-b border-[#E7E4DC] bg-[#FCFBF8]">
          <div className="flex items-center gap-3">
            {/* Window control dots */}
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <div className="w-2.5 h-2.5 rounded-full bg-[#E7E4DC]" />
              <div className="w-2.5 h-2.5 rounded-full bg-[#E7E4DC]" />
              <div className="w-2.5 h-2.5 rounded-full bg-[#E7E4DC]" />
            </div>
            <div className="h-3.5 w-[1px] bg-[#E7E4DC] mx-1" />
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[#111111] tracking-tight">
                TAYO Opportunity Intelligence Engine
              </span>
              <span className="hidden md:inline-block text-[11px] font-mono text-[#6B6B67]">
                v2.4 · Deterministic Matching Active
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-[11px] font-mono text-[#6B6B67] bg-[#F8F7F3] border border-[#E7E4DC] px-3 py-1 rounded-full">
            <BeaconDot status="active" />
            <span className="hidden sm:inline">Verification Status:</span>
            <span className="font-semibold text-[#111111]">Live Telemetry</span>
          </div>
        </div>

        {/* Workspace Two-Column Architecture */}
        <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[460px]">
          {/* Left Column: Opportunities List & Candidate Trajectory */}
          <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-[#E7E4DC] bg-[#FCFBF8]/50 p-4 sm:p-5 flex flex-col justify-between">
            <div className="space-y-4">
              {/* Candidate Ingested Context Header */}
              <div className="p-3.5 rounded-xl bg-white border border-[#E7E4DC] space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono uppercase text-[10px] text-[#6B6B67] tracking-wider">
                    Candidate Profile Ingested
                  </span>
                  <span className="font-mono text-[11px] text-[#2563EB] font-bold">
                    96.4% Signal
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-full bg-[#111111] text-white flex items-center justify-center text-xs font-bold shrink-0">
                    S
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-xs font-bold text-[#111111] truncate">
                      Shashwat Upadhyay
                    </span>
                    <span className="text-[11px] text-[#666666] truncate font-mono">
                      Computer Vision · Systems Research
                    </span>
                  </div>
                </div>
                <div className="pt-2 border-t border-[#F0EDE6] flex items-center justify-between text-[11px] text-[#6B6B67] font-mono">
                  <span>4 Papers Indexed</span>
                  <span>·</span>
                  <span>18 OSS Repos</span>
                  <span>·</span>
                  <span className="text-[#047857]">Verified</span>
                </div>
              </div>

              {/* Opportunities List */}
              <div className="space-y-2">
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#6B6B67] px-1">
                  Surfaced Matches (3 Active Calls)
                </div>

                {opportunities.map((opp) => {
                  const isSelected = selectedId === opp.id;
                  return (
                    <button
                      key={opp.id}
                      onClick={() => setSelectedId(opp.id)}
                      className={cn(
                        "w-full p-3 rounded-xl border text-left transition-all cursor-pointer block",
                        isSelected
                          ? "bg-white border-[#111111] shadow-xs ring-1 ring-black/5"
                          : "bg-white/60 border-[#E7E4DC] hover:border-[#BFB9AC] hover:bg-white"
                      )}
                    >
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-mono font-medium text-[#6B6B67]">
                          {opp.institution}
                        </span>
                        <span className="font-mono font-bold text-[#2563EB]">
                          {opp.matchScore} Fit
                        </span>
                      </div>
                      <div className="text-xs font-bold text-[#111111] leading-tight truncate">
                        {opp.role}
                      </div>
                      <div className="text-[11px] text-[#666666] truncate mt-0.5">
                        {opp.lab}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bottom Status Rule */}
            <div className="mt-4 pt-3 border-t border-[#E7E4DC] flex items-center justify-between text-[11px] font-mono text-[#6B6B67]">
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#047857]" />
                <span>Eligibility checked across all 3 calls</span>
              </div>
              <span>Zero Spam</span>
            </div>
          </div>

          {/* Right Column: Deterministic Match Reasoning & Action (Why TAYO Surfaced This) */}
          <div className="lg:col-span-7 p-5 sm:p-7 bg-white flex flex-col justify-between">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeOpp.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="space-y-5"
              >
                {/* Active Opportunity Header */}
                <div className="pb-4 border-b border-[#E7E4DC]">
                  <div className="flex items-center justify-between gap-2 flex-wrap mb-1">
                    <Badge variant="cobalt" className="text-[10px] font-mono">
                      {activeOpp.institution} · {activeOpp.location}
                    </Badge>
                    <div className="flex items-center gap-3 text-xs font-mono text-[#6B6B67]">
                      <span>{activeOpp.stipend}</span>
                      <span>·</span>
                      <span className="text-[#111111] font-semibold">{activeOpp.deadline}</span>
                    </div>
                  </div>
                  <h3 className="text-lg sm:text-xl font-bold text-[#111111] tracking-tight">
                    {activeOpp.role}
                  </h3>
                  <p className="text-xs text-[#666666] mt-0.5">
                    {activeOpp.lab}
                  </p>
                </div>

                {/* Why TAYO Surfaced This - Deterministic Evidence Breakdown */}
                <div className="space-y-3">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-[#6B6B67] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
                    <span>Why TAYO Surfaced This Opportunity</span>
                  </div>

                  <div className="space-y-2.5 text-xs">
                    <div className="flex items-start gap-2.5 p-2.5 rounded-lg bg-[#FCFBF8] border border-[#F0EDE6]">
                      <CheckCircle2 className="w-4 h-4 text-[#047857] shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold text-[#111111]">Research Overlap: </span>
                        <span className="text-[#555555]">{activeOpp.reasons.researchOverlap}</span>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5 p-2.5 rounded-lg bg-[#FCFBF8] border border-[#F0EDE6]">
                      <CheckCircle2 className="w-4 h-4 text-[#047857] shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold text-[#111111]">Skill Competencies: </span>
                        <span className="text-[#555555]">{activeOpp.reasons.skillOverlap}</span>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5 p-2.5 rounded-lg bg-[#FCFBF8] border border-[#F0EDE6]">
                      <CheckCircle2 className="w-4 h-4 text-[#047857] shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold text-[#111111]">Academic Eligibility: </span>
                        <span className="text-[#555555]">{activeOpp.reasons.eligibility}</span>
                      </div>
                    </div>

                    {/* Missing Requirement / Gap Warning */}
                    <div className="flex items-start gap-2.5 p-2.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A]">
                      <AlertCircle className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold text-[#B45309]">Prerequisite Alert: </span>
                        <span className="text-[#78350F]">{activeOpp.missingRequirement}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Next Action Box */}
                <div className="pt-4 border-t border-[#E7E4DC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs">
                    <span className="text-[#6B6B67] block text-[10px] font-mono uppercase">
                      Recommended Next Step
                    </span>
                    <span className="font-bold text-[#111111] text-xs sm:text-sm">
                      {activeOpp.nextAction}
                    </span>
                  </div>

                  <Button
                    size="sm"
                    variant="primary"
                    className="gap-1.5 text-xs font-semibold px-4 shadow-xs"
                    asChild
                  >
                    <a href="#why-tayo">
                      <span>Inspect Evidence</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </a>
                  </Button>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}
