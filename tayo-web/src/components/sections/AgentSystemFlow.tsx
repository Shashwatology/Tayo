"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Fingerprint,
  FolderGit2,
  Radar,
  Library,
  ShieldCheck,
  CheckCircle,
  PlayCircle,
  Sparkles,
} from "lucide-react";
import { BeaconDot } from "@/components/motion/MotionPrimitives";
import { cn } from "@/lib/utils";

export function AgentSystemFlow() {
  const [selectedAgent, setSelectedAgent] = useState(0);

  const pipeline = [
    {
      id: "identity",
      name: "Identity",
      tagline: "Profile & Context Engine",
      icon: Fingerprint,
      status: "Idle · Ingested",
      payload: "Student context, academic stage, mathematical and coursework prerequisites.",
      input: "CV, GitHub, Course History",
      output: "Structured Candidate Vector",
    },
    {
      id: "portfolio",
      name: "Portfolio",
      tagline: "Code & Artifact Analyzer",
      icon: FolderGit2,
      status: "Verified",
      payload: "Deep static analysis of repositories, commits, paper drafts, and algorithmic mastery.",
      input: "Raw Git Repos & PDFs",
      output: "Verified Technical Competencies",
    },
    {
      id: "discovery",
      name: "Discovery",
      tagline: "Global Opportunity Scanner",
      icon: Radar,
      status: "Continuous Crawl",
      payload: "Scans university labs, professor websites, ERC/NSF grants, and rolling research calls.",
      input: "Global Research Web & Portals",
      output: "Live Opportunities Feed",
    },
    {
      id: "research",
      name: "Research",
      tagline: "Faculty Publication Radar",
      icon: Library,
      status: "Active",
      payload: "Extracts professor recent papers, ICCV/NeurIPS/ICLR accepted drafts, and active lab questions.",
      input: "arXiv, Semantic Scholar, DBLP",
      output: "Faculty Research Fingerprint",
    },
    {
      id: "verification",
      name: "Verification",
      tagline: "Eligibility & Funding Gate",
      icon: ShieldCheck,
      status: "Passed",
      payload: "Validates citizenship, stipend funding status, minimum GPA constraints, and deadline accuracy.",
      input: "Institutional Bylaws & Grants",
      output: "Zero-Risk Qualified Leads",
    },
    {
      id: "matching",
      name: "Matching",
      tagline: "Semantic Fit Engine",
      icon: CheckCircle,
      status: "Evaluating",
      payload: "Computes multi-dimensional alignment between candidate trajectory and professor's needs.",
      input: "Candidate Vector + Lab Vector",
      output: "Fit Score & Reason Matrix",
    },
    {
      id: "action",
      name: "Action",
      tagline: "Human-in-the-Loop Execution",
      icon: PlayCircle,
      status: "Awaiting Confirmation",
      payload: "Synthesizes tailored outreach memos and manages follow-up timelines with 100% human approval.",
      input: "Fit Evidence + Templates",
      output: "Ready-to-Send Application Memo",
    },
  ];

  const current = pipeline[selectedAgent];

  return (
    <section className="py-20 px-4 sm:px-6 bg-[#FCFBF8] border-b border-[#E7E4DC]">
      <div className="max-w-[1180px] mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <span className="text-[11px] font-mono uppercase tracking-[0.2em] font-semibold text-[#2563EB]">
            AGENT INTELLIGENCE
          </span>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#111111] mt-2">
            A cohesive system, not isolated bots
          </h2>
          <p className="mt-3 text-sm sm:text-base text-[#666666]">
            Seven specialized agents collaborate in an asynchronous, deterministic pipeline to discover, verify, and prepare your next move.
          </p>
        </div>

        {/* Horizontal System Pipeline Track */}
        <div className="relative mb-12">
          {/* Connector Rail Line (Desktop) */}
          <div className="hidden lg:block absolute top-7 left-12 right-12 h-[2px] bg-[#E7E4DC] -z-0" />

          {/* Nodes Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 sm:gap-4 relative z-10">
            {pipeline.map((agent, idx) => {
              const isSelected = selectedAgent === idx;
              const Icon = agent.icon;
              return (
                <button
                  key={agent.id}
                  onClick={() => setSelectedAgent(idx)}
                  className={cn(
                    "flex flex-col items-center p-3 sm:p-4 rounded-2xl border transition-all text-center cursor-pointer group bg-white",
                    isSelected
                      ? "border-[#111111] shadow-sm ring-1 ring-black/10"
                      : "border-[#E7E4DC] hover:border-[#BFB9AC]"
                  )}
                >
                  <div
                    className={cn(
                      "w-11 h-11 rounded-xl flex items-center justify-center border transition-colors mb-2.5",
                      isSelected
                        ? "bg-[#111111] text-white border-black"
                        : "bg-[#F8F7F3] text-[#555555] border-[#E7E4DC] group-hover:text-[#111111]"
                    )}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-bold text-[#111111] tracking-tight">
                    {agent.name}
                  </span>
                  <span className="text-[10px] font-mono text-[#8E8B82] mt-0.5">
                    Step 0{idx + 1}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Agent Inspector Terminal / Card */}
        <div className="bg-white rounded-3xl border border-[#E7E4DC] p-6 sm:p-8 shadow-[0_2px_12px_rgba(0,0,0,0.02)]">
          <AnimatePresence mode="wait">
            <motion.div
              key={current.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25 }}
              className="space-y-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-[#E7E4DC] gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#111111] text-white flex items-center justify-center">
                    <current.icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-[#111111]">
                      {current.name} Agent
                    </h3>
                    <p className="text-xs text-[#666666] font-mono">
                      {current.tagline}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs font-mono text-[#666666] bg-[#F8F7F3] px-3 py-1.5 rounded-full border border-[#E7E4DC]">
                  <BeaconDot status="active" />
                  <span>State: {current.status}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
                <div className="bg-[#FCFBF8] p-4 rounded-xl border border-[#E7E4DC] space-y-1">
                  <span className="text-[#8E8B82] font-mono uppercase tracking-wider text-[10px]">
                    Input Ingestion
                  </span>
                  <p className="font-medium text-[#111111]">{current.input}</p>
                </div>
                <div className="bg-[#FCFBF8] p-4 rounded-xl border border-[#E7E4DC] space-y-1">
                  <span className="text-[#8E8B82] font-mono uppercase tracking-wider text-[10px]">
                    System Output
                  </span>
                  <p className="font-medium text-[#111111]">{current.output}</p>
                </div>
                <div className="bg-[#FCFBF8] p-4 rounded-xl border border-[#E7E4DC] space-y-1">
                  <span className="text-[#8E8B82] font-mono uppercase tracking-wider text-[10px]">
                    Execution Model
                  </span>
                  <p className="font-medium text-[#111111]">
                    Deterministic + Verified Grounding
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#F8F7F3] border border-[#E7E4DC] text-xs text-[#555555] leading-relaxed flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-[#111111]">Agent Specification: </span>
                  {current.payload}
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
