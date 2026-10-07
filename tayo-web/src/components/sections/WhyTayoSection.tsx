"use client";

import React, { useState } from "react";
import { FadeIn } from "@/components/motion/MotionPrimitives";
import { Badge } from "@/components/ui/badge";
import {
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  FileText,
  GitBranch,
  ShieldCheck,
  Building2,
} from "lucide-react";
import { cn } from "@/lib/utils";

export function WhyTayoSection() {
  const [selectedCase, setSelectedCase] = useState<number>(0);

  const cases = [
    {
      institution: "EPFL · VILAB",
      role: "Visiting Student Researcher",
      pi: "Prof. Dupont",
      confidence: "98% Deterministic Fit",
      verifiedAt: "Today at 09:15 CET",
      profileEvidence: "4 preprints in 3D reconstruction, 18 OSS repos, advanced CUDA C++ experience.",
      opportunityEvidence: "Lab active grant ERC-2024-STG focuses on real-time neural rendering and novel view synthesis.",
      researchOverlap: "99% alignment between your fast-splat repository and the lab's ICCV 2025 submission trajectory.",
      eligibility: "Open to international Master's/PhD candidates. Full CHF 2,400/month research stipend guaranteed.",
      missingRequirements: "1 academic advisor recommendation letter required prior to formal interview stage.",
      actionBrief: "Generated 1-page technical memo citing Prof. Dupont's 2024 paper with repository benchmark.",
    },
    {
      institution: "Max Planck Institute",
      role: "Summer Research Fellow",
      pi: "Prof. Dr. Schölkopf Group",
      confidence: "95% Deterministic Fit",
      verifiedAt: "Yesterday at 16:40 CET",
      profileEvidence: "Demonstrated competence in equivariant graph neural networks and formal verification.",
      opportunityEvidence: "New cohort call in causality and representation learning for autonomous decision systems.",
      researchOverlap: "Strong overlap with your NeurIPS workshop paper on structured latent spaces.",
      eligibility: "Fully funded research stay (€1,950/mo) with complete campus housing accommodation provided.",
      missingRequirements: "Official English academic transcript must be uploaded via application portal.",
      actionBrief: "Drafted research intent letter emphasizing geometric invariance experiments.",
    },
  ];

  const current = cases[selectedCase];

  return (
    <section id="why-tayo" className="py-24 px-4 sm:px-6 bg-[#FCFBF8] border-b border-[#E7E4DC]">
      <div className="max-w-[1180px] mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <FadeIn>
            <span className="type-meta text-[#2563EB]">
              SIGNATURE INTERACTION
            </span>
            <h2 className="type-display-md text-[#111111] mt-2">
              Why this opportunity?
            </h2>
            <p className="mt-3 type-body text-[#666666]">
              No black-box mystery. TAYO inspects the literal evidence behind every recommendation, explaining both strengths and missing requirements.
            </p>
          </FadeIn>
        </div>

        {/* Case Switcher Pills */}
        <div className="flex justify-center mb-8">
          <div className="inline-flex p-1 rounded-full bg-white border border-[#E7E4DC] shadow-xs">
            {cases.map((c, idx) => (
              <button
                key={c.institution}
                onClick={() => setSelectedCase(idx)}
                className={cn(
                  "px-4 py-2 rounded-full text-xs font-mono font-medium transition-all cursor-pointer",
                  selectedCase === idx
                    ? "bg-[#111111] text-white shadow-xs font-semibold"
                    : "text-[#666666] hover:text-[#111111]"
                )}
              >
                {c.institution}
              </button>
            ))}
          </div>
        </div>

        {/* Deep Reasoning Matrix Card */}
        <div className="bg-white rounded-3xl border border-[#E7E4DC] p-6 sm:p-10 shadow-[0_4px_24px_rgba(0,0,0,0.03)]">
          {/* Header Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-[#E7E4DC] gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Badge variant="cobalt" className="type-meta text-[10px]">
                  {current.confidence}
                </Badge>
                <span className="type-meta text-[#6B6B67]">
                  Verified: {current.verifiedAt}
                </span>
              </div>
              <h3 className="type-heading-xl text-[#111111]">
                {current.role}
              </h3>
              <p className="text-xs text-[#666666] mt-0.5">
                {current.institution} · Faculty PI: {current.pi}
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs font-mono text-[#047857] bg-[#ECFDF5] border border-[#A7F3D0] px-3.5 py-1.5 rounded-full shrink-0">
              <ShieldCheck className="w-4 h-4" />
              <span>Full Verification Audit Passed</span>
            </div>
          </div>

          {/* 6 Evidence Cells Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pt-6 text-xs">
            {/* Cell 1: Profile Evidence */}
            <div className="p-4 rounded-2xl bg-[#FCFBF8] border border-[#E7E4DC] space-y-2">
              <div className="flex items-center gap-2 text-[#6B6B67] type-meta text-[10px]">
                <FileText className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>Profile Evidence</span>
              </div>
              <p className="text-[#333333] leading-relaxed font-medium">
                {current.profileEvidence}
              </p>
            </div>

            {/* Cell 2: Opportunity Evidence */}
            <div className="p-4 rounded-2xl bg-[#FCFBF8] border border-[#E7E4DC] space-y-2">
              <div className="flex items-center gap-2 text-[#6B6B67] type-meta text-[10px]">
                <Building2 className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>Opportunity Evidence</span>
              </div>
              <p className="text-[#333333] leading-relaxed font-medium">
                {current.opportunityEvidence}
              </p>
            </div>

            {/* Cell 3: Research Overlap */}
            <div className="p-4 rounded-2xl bg-[#FCFBF8] border border-[#E7E4DC] space-y-2">
              <div className="flex items-center gap-2 text-[#6B6B67] type-meta text-[10px]">
                <GitBranch className="w-3.5 h-3.5 text-[#047857]" />
                <span>Research Overlap</span>
              </div>
              <p className="text-[#333333] leading-relaxed font-medium">
                {current.researchOverlap}
              </p>
            </div>

            {/* Cell 4: Academic Eligibility */}
            <div className="p-4 rounded-2xl bg-[#FCFBF8] border border-[#E7E4DC] space-y-2">
              <div className="flex items-center gap-2 text-[#6B6B67] type-meta text-[10px]">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#047857]" />
                <span>Eligibility &amp; Funding</span>
              </div>
              <p className="text-[#333333] leading-relaxed font-medium">
                {current.eligibility}
              </p>
            </div>

            {/* Cell 5: Missing Requirements Alert */}
            <div className="p-4 rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] space-y-2">
              <div className="flex items-center gap-2 text-[#B45309] type-meta text-[10px]">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Missing Requirement</span>
              </div>
              <p className="text-[#78350F] leading-relaxed font-medium">
                {current.missingRequirements}
              </p>
            </div>

            {/* Cell 6: Recommended Action */}
            <div className="p-4 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] space-y-2">
              <div className="flex items-center gap-2 text-[#1D4ED8] type-meta text-[10px]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Action Playbook</span>
              </div>
              <p className="text-[#1E3A8A] leading-relaxed font-medium">
                {current.actionBrief}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
