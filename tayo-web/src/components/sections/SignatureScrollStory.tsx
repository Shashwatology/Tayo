"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  User,
  Cpu,
  Radio,
  ShieldCheck,
  CheckCircle2,
  Send,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function SignatureScrollStory() {
  const [activeStep, setActiveStep] = useState(0);

  const stages = [
    {
      stepNumber: "01",
      id: "profile",
      name: "PROFILE",
      title: "Your identity and work, captured in depth",
      description:
        "TAYO ingests your projects, papers, GitHub commits, and mathematical coursework without forcing you into rigid dropdown forms.",
      icon: User,
      evidenceTitle: "Candidate Data Model",
      card: {
        heading: "Academic & Engineering Profile",
        sub: "Verified Trajectory",
        items: [
          { label: "Core Focus", val: "Computer Vision & Generative Geometry" },
          { label: "Artifacts", val: "2 Workshop Preprints, 14 OSS Repositories" },
          { label: "Competencies", val: "PyTorch · CUDA C++ · Diffusion Models · NeRFs" },
          { label: "Availability", val: "Summer 2026 (4–6 months duration)" },
        ],
        badge: "Profile Ingested",
      },
    },
    {
      stepNumber: "02",
      id: "understand",
      name: "UNDERSTAND",
      title: "TAYO extracts your unique trajectory",
      description:
        "It analyzes your actual technical depth, research direction, and velocity — understanding who you are before looking at opportunities.",
      icon: Cpu,
      evidenceTitle: "Competency Synthesis",
      card: {
        heading: "Trajectory Diagnostics",
        sub: "Vector Model",
        items: [
          { label: "Primary Strength", val: "Geometric Deep Learning & 3D Reconstruction" },
          { label: "Growth Vector", val: "Real-time Autonomous Perception" },
          { label: "Prerequisites", val: "Linear Algebra, GPU Memory Optimization" },
          { label: "Target Post", val: "Visiting Student Researcher, Research Intern" },
        ],
        badge: "Vector Mapped",
      },
    },
    {
      stepNumber: "03",
      id: "discover",
      name: "DISCOVER",
      title: "Opportunity signals begin appearing",
      description:
        "TAYO scans university labs, corporate R&D units, and competitive fellowships, identifying unadvertised openings and verified listings.",
      icon: Radio,
      evidenceTitle: "Signal Telemetry",
      card: {
        heading: "Live Opportunity Telemetry",
        sub: "34 Signals Detected",
        items: [
          { label: "EPFL · VILAB", val: "Multimodal 3D Vision (Prof. Dupont) · Open" },
          { label: "Max Planck Institute", val: "Geometric Learning Group · New call" },
          { label: "Stanford AI Lab", val: "Autonomous Driving Perception · Funded" },
          { label: "INRIA Paris", val: "Generative Models Resident · Rolling call" },
        ],
        badge: "34 Active Opportunities",
      },
    },
    {
      stepNumber: "04",
      id: "verify",
      name: "VERIFY",
      title: "Deterministic eligibility & funding audit",
      description:
        "Before presenting an opportunity, TAYO cross-references institutional bylaws, visa constraints, stipend guarantees, and deadline validity.",
      icon: ShieldCheck,
      evidenceTitle: "Eligibility Audit",
      card: {
        heading: "Funding & Prerequisite Gate",
        sub: "Zero Risk Verified",
        items: [
          { label: "Funding Benchmark", val: "Monthly research stipend guaranteed (No unpaid roles)" },
          { label: "Visa Eligibility", val: "J-1 / Swiss research visa sponsorship supported" },
          { label: "Prerequisites", val: "Student status active through Autumn 2026" },
          { label: "Deadline Validity", val: "Verified against direct faculty calendar" },
        ],
        badge: "Verified Legitimacy",
      },
    },
    {
      stepNumber: "05",
      id: "match",
      name: "MATCH",
      title: "Relevant opportunities move into focus",
      description:
        "Every candidate is scored against real prerequisites, professor publication history, and past cohort profiles with transparent reasoning.",
      icon: CheckCircle2,
      evidenceTitle: "Evidence & Fit Score",
      card: {
        heading: "Fit Audit: EPFL VILAB",
        sub: "98% Compatibility",
        items: [
          { label: "Faculty Alignment", val: "Prof. Dupont published on Gaussian Splatting (99%)" },
          { label: "Codebase Evidence", val: "Your repo fast-splat matches required CUDA stack" },
          { label: "Funding Guarantee", val: "CHF 2,400/month research stipend guaranteed" },
          { label: "Prerequisite Alert", val: "Requires 1 academic advisor recommendation letter" },
        ],
        badge: "98% Verified Match",
      },
    },
    {
      stepNumber: "06",
      id: "act",
      name: "ACT",
      title: "Next action becomes clear and effortless",
      description:
        "TAYO generates personalized research outreach memos, application checklists, and deadline trackers for your final human approval.",
      icon: Send,
      evidenceTitle: "Action Playbook",
      card: {
        heading: "Action Plan: Application Ready",
        sub: "Ready for Human Review",
        items: [
          { label: "Outreach Memo", val: "Drafted citing Prof. Dupont's 2025 ICCV paper" },
          { label: "CV Supplement", val: "Tailored 1-page research highlights prepared" },
          { label: "Target Send Date", val: "Tuesday 09:30 CET (Optimal opening window)" },
          { label: "Safeguard", val: "Never auto-sends. Requires your confirmation." },
        ],
        badge: "Ready to Execute",
      },
    },
  ];

  const current = stages[activeStep];

  return (
    <section id="how-it-works" className="py-24 px-4 sm:px-6 bg-[#FCFBF8] border-y border-[#E7E4DC]">
      <div className="max-w-[1180px] mx-auto">
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-14">
          <span className="type-meta text-[#2563EB]">
            THE TAYO METHOD
          </span>
          <h2 className="type-display-md text-[#111111] mt-2">
            From potential → opportunity
          </h2>
          <p className="mt-3 type-body text-[#666666]">
            A continuous, deterministic progression that understands who you are before surfacing where you belong.
          </p>
        </div>

        {/* 6-Stage Linear Rail Track */}
        <div className="flex items-center justify-start sm:justify-center gap-2 overflow-x-auto pb-4 mb-10 no-scrollbar">
          {stages.map((s, idx) => {
            const isActive = activeStep === idx;
            return (
              <button
                key={s.id}
                onClick={() => setActiveStep(idx)}
                className={cn(
                  "flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-mono font-medium transition-all shrink-0 cursor-pointer border",
                  isActive
                    ? "bg-[#111111] text-white border-black shadow-xs"
                    : "bg-white text-[#666666] border-[#E7E4DC] hover:border-[#BFB9AC] hover:text-[#111111]"
                )}
              >
                <span className={cn("text-[10px] font-bold", isActive ? "text-white" : "text-[#8E8B82]")}>
                  {s.stepNumber}
                </span>
                <span>{s.name}</span>
              </button>
            );
          })}
        </div>

        {/* Main Stage Display Card */}
        <div className="bg-white rounded-3xl border border-[#E7E4DC] p-6 sm:p-10 shadow-[0_2px_16px_rgba(0,0,0,0.02)] grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Narrative Column */}
          <div className="lg:col-span-5 space-y-5">
            <div className="inline-flex items-center gap-2 text-xs font-mono text-[#2563EB] bg-[#EFF6FF] px-3 py-1 rounded-full border border-[#BFDBFE]">
              <span>Stage {current.stepNumber} of 06</span>
              <span>·</span>
              <span className="font-semibold">{current.name}</span>
            </div>

            <h3 className="type-heading-xl text-[#111111]">
              {current.title}
            </h3>

            <p className="type-body text-[#555555]">
              {current.description}
            </p>

            <div className="pt-3 flex items-center gap-3">
              <Button
                variant="primary"
                size="sm"
                onClick={() => setActiveStep((prev) => (prev + 1) % stages.length)}
                className="gap-1.5"
              >
                <span>{activeStep === stages.length - 1 ? "Start Over" : "Next Stage"}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
              <span className="text-xs font-mono text-[#6B6B67]">
                Click or step through the flow
              </span>
            </div>
          </div>

          {/* Right Visual Evidence Display */}
          <div className="lg:col-span-7">
            <AnimatePresence mode="wait">
              <motion.div
                key={current.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                className="rounded-2xl border border-[#E7E4DC] bg-[#FCFBF8] p-5 sm:p-7 shadow-xs relative overflow-hidden"
              >
                {/* Visual Header */}
                <div className="flex items-center justify-between pb-4 border-b border-[#E7E4DC]">
                  <div>
                    <div className="type-meta text-[#6B6B67]">
                      {current.evidenceTitle}
                    </div>
                    <div className="type-heading-md text-[#111111] mt-0.5">
                      {current.card.heading}
                    </div>
                  </div>
                  <Badge variant="cobalt">
                    {current.card.badge}
                  </Badge>
                </div>

                {/* Evidence Items Rows */}
                <div className="divide-y divide-[#EFECE4] my-2">
                  {current.card.items.map((item, i) => (
                    <div key={i} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                      <span className="font-medium text-[#666666] w-36 shrink-0">
                        {item.label}
                      </span>
                      <span className="font-mono text-[#111111] text-right sm:text-left flex-1 font-medium">
                        {item.val}
                      </span>
                    </div>
                  ))}
                </div>

                {/* System Verification Notice */}
                <div className="mt-4 pt-3 border-t border-[#E7E4DC] flex items-center justify-between text-[11px] text-[#6B6B67] font-mono">
                  <div className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
                    <span>Real-time semantic verification</span>
                  </div>
                  <span className="text-[#6B6B67]">Deterministic Matching</span>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
