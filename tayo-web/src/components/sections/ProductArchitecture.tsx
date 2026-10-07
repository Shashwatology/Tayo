"use client";

import React, { useState } from "react";
import { FadeIn } from "@/components/motion/MotionPrimitives";
import {
  BrainCircuit,
  Compass,
  FileCheck2,
  SendHorizontal,
  GitFork,
} from "lucide-react";
import { cn } from "@/lib/utils";

export function ProductArchitecture() {
  const [activeTier, setActiveTier] = useState(0);

  const tiers = [
    {
      id: "understand",
      step: "01",
      name: "UNDERSTAND",
      icon: BrainCircuit,
      heading: "Profile & Context Ingestion",
      summary: "Evaluates your actual engineering mastery, paper preprints, and research ambition without forcing you into rigid dropdowns.",
      details: [
        "Static code analysis of GitHub repositories (CUDA, PyTorch, JAX)",
        "Mathematical and seminar coursework prerequisite mapping",
        "Target research vectors and geographic flexibility",
      ],
    },
    {
      id: "discover",
      step: "02",
      name: "DISCOVER",
      icon: Compass,
      heading: "Continuous Opportunity Radar",
      summary: "Indexes active lab openings, European & NSF grants, visiting scholar positions, and corporate R&D residencies.",
      details: [
        "Crawls faculty websites and departmental announcement boards",
        "Tracks funded grant allocations before commercial postings appear",
        "Continuous background monitoring of lab cohort openings",
      ],
    },
    {
      id: "intelligence",
      step: "03",
      name: "INTELLIGENCE",
      icon: FileCheck2,
      heading: "Deterministic Fit & Verification",
      summary: "Never a black-box percentage. Every recommendation breaks down exact citation overlap, required skills, and prerequisite satisfaction.",
      details: [
        "Faculty publication citation analysis (ICCV, NeurIPS, ICLR, ICML)",
        "Explicit gap detection (e.g. missing recommendation letters)",
        "Verified funding guarantee check (stipend and visa eligibility)",
      ],
    },
    {
      id: "action",
      step: "04",
      name: "ACTION",
      icon: SendHorizontal,
      heading: "Human-in-the-Loop Execution",
      summary: "Synthesizes tailored outreach briefs citing recent faculty preprints, tracks deadlines, and awaits your final confirmation.",
      details: [
        "Outreach memos customized to specific professor investigations",
        "1-page research supplement and artifact links prepared",
        "Zero auto-sending — 100% user-confirmed dispatching",
      ],
    },
    {
      id: "relationship",
      step: "05",
      name: "RELATIONSHIP",
      icon: GitFork,
      heading: "Long-Term Trajectory Mapping",
      summary: "Manages interview scheduling, response velocity, follow-up milestones, and subsequent career milestones.",
      details: [
        "Interview preparation briefings on lab history and current challenges",
        "Follow-up scheduling during optimal academic response windows",
        "Continuous feedback loop improving future match calibration",
      ],
    },
  ];

  const current = tiers[activeTier];

  return (
    <section id="product" className="py-24 px-4 sm:px-6">
      <div className="max-w-[1180px] mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <FadeIn>
            <span className="type-meta text-[#2563EB]">
              PRODUCT ARCHITECTURE
            </span>
            <h2 className="type-display-md text-[#111111] mt-2">
              Five layers of deliberate intelligence
            </h2>
            <p className="mt-3 type-body text-[#666666]">
              A customer-facing system designed around how premier research labs and deep-tech institutions actually evaluate candidates.
            </p>
          </FadeIn>
        </div>

        {/* Unified Horizontal Stepper */}
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 pb-8 border-b border-[#E7E4DC]">
          {tiers.map((t, idx) => {
            const isSelected = activeTier === idx;
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTier(idx)}
                className={cn(
                  "p-3.5 rounded-2xl text-left transition-all cursor-pointer border",
                  isSelected
                    ? "bg-white border-[#111111] shadow-xs ring-1 ring-black/5"
                    : "bg-[#FCFBF8] border-[#E7E4DC] hover:border-[#BFB9AC] text-[#666666]"
                )}
              >
                <div className="flex items-center justify-between mb-2">
                  <div
                    className={cn(
                      "w-8 h-8 rounded-lg flex items-center justify-center border",
                      isSelected
                        ? "bg-[#111111] text-white border-black"
                        : "bg-white text-[#555555] border-[#E7E4DC]"
                    )}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="type-meta text-[#6B6B67]">
                    {t.step}
                  </span>
                </div>
                <div className="text-xs font-bold text-[#111111]">
                  {t.name}
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Layer Display Card */}
        <div className="pt-8">
          <div className="bg-white rounded-3xl border border-[#E7E4DC] p-6 sm:p-10 shadow-[0_2px_12px_rgba(0,0,0,0.02)] grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-4">
              <div className="inline-flex items-center gap-2 type-meta text-[#2563EB] bg-[#EFF6FF] px-3 py-1 rounded-full border border-[#BFDBFE]">
                <span>Layer {current.step}</span>
                <span>·</span>
                <span>{current.name}</span>
              </div>

              <h3 className="type-heading-xl text-[#111111]">
                {current.heading}
              </h3>

              <p className="type-body text-[#555555]">
                {current.summary}
              </p>
            </div>

            <div className="lg:col-span-6 space-y-2.5">
              <span className="type-meta text-[#6B6B67] block mb-2">
                Core Capabilities &amp; Verification
              </span>
              {current.details.map((detail, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-3 p-3.5 rounded-xl bg-[#FCFBF8] border border-[#F0EDE6] text-xs text-[#333333]"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB] mt-1.5 shrink-0" />
                  <span className="font-medium leading-relaxed">{detail}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
