"use client";

import React, { useState } from "react";
import { FadeIn, BeaconDot } from "@/components/motion/MotionPrimitives";
import {
  CheckCircle2,
  RefreshCw,
  Terminal,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export function AgentActivitySection() {
  const [activeStep, setActiveStep] = useState(3); // 3 is "Matching opportunities" active

  const tasks = [
    {
      label: "Candidate profile analyzed",
      detail: "4 arXiv preprints, 18 OSS repositories, and advanced CUDA benchmarks indexed.",
      status: "completed",
    },
    {
      label: "Global opportunity signals discovered",
      detail: "34 active European, North American, and Asian research lab calls discovered.",
      status: "completed",
    },
    {
      label: "Prerequisites & funding eligibility audited",
      detail: "Validated full research stipend guarantee, visa sponsorship, and degree status.",
      status: "completed",
    },
    {
      label: "Matching candidates to lab research trajectory",
      detail: "Computing multi-dimensional semantic overlap with Prof. Dupont (EPFL VILAB).",
      status: "in-progress",
    },
    {
      label: "Synthesizing research outreach brief",
      detail: "Awaiting candidate human review before any outreach or scheduling occurs.",
      status: "pending",
    },
  ];

  const handleSimulate = () => {
    setActiveStep(0);
    const t1 = setTimeout(() => setActiveStep(1), 400);
    const t2 = setTimeout(() => setActiveStep(2), 800);
    const t3 = setTimeout(() => setActiveStep(3), 1200);
    const t4 = setTimeout(() => setActiveStep(4), 1600);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  };

  return (
    <section className="py-24 px-4 sm:px-6">
      <div className="max-w-[1180px] mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <FadeIn>
            <span className="type-meta text-[#2563EB]">
              LIVE SYSTEM STATE
            </span>
            <h2 className="type-display-md text-[#111111] mt-2">
              TAYO is working
            </h2>
            <p className="mt-3 type-body text-[#666666]">
              A continuous, observable background telemetry loop. See exact deterministic stages without simulated fake loading spinners.
            </p>
          </FadeIn>
        </div>

        {/* Live Activity Terminal Card */}
        <div className="max-w-3xl mx-auto bg-white rounded-3xl border border-[#E7E4DC] p-6 sm:p-9 shadow-[0_2px_16px_rgba(0,0,0,0.02)]">
          {/* Header */}
          <div className="flex items-center justify-between pb-5 border-b border-[#E7E4DC]">
            <div className="flex items-center gap-2.5">
              <Terminal className="w-4 h-4 text-[#111111]" />
              <span className="text-xs font-bold text-[#111111] tracking-tight">
                Live Opportunity Match Telemetry
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleSimulate}
                className="h-7 px-3 text-[11px] font-mono gap-1.5"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Simulate Step</span>
              </Button>
            </div>
          </div>

          {/* Task Pipeline List */}
          <div className="divide-y divide-[#EFECE4] my-2">
            {tasks.map((task, idx) => {
              const isCompleted = idx < activeStep;
              const isInProgress = idx === activeStep;
              const isPending = idx > activeStep;

              return (
                <div
                  key={task.label}
                  className="py-4 flex items-start gap-3.5 transition-colors"
                >
                  <div className="mt-0.5 shrink-0">
                    {isCompleted && (
                      <CheckCircle2 className="w-4 h-4 text-[#047857]" />
                    )}
                    {isInProgress && (
                      <BeaconDot status="active" />
                    )}
                    {isPending && (
                      <div className="w-3.5 h-3.5 rounded-full border-2 border-[#D1CDC2]" />
                    )}
                  </div>

                  <div className="flex-1 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-bold ${
                          isCompleted
                            ? "text-[#111111]"
                            : isInProgress
                            ? "text-[#2563EB]"
                            : "text-[#8E8B82]"
                        }`}
                      >
                        {task.label}
                      </span>
                      <span className="type-meta text-[10px] text-[#6B6B67]">
                        {isCompleted
                          ? "✓ Verified"
                          : isInProgress
                          ? "● Computing"
                          : "○ Queued"}
                      </span>
                    </div>
                    <p className="text-xs text-[#666666]">
                      {task.detail}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Footer Guarantee */}
          <div className="mt-4 pt-4 border-t border-[#E7E4DC] flex items-center justify-between text-[11px] font-mono text-[#6B6B67]">
            <span>Deterministic state execution</span>
            <span className="text-[#047857] font-semibold">100% Auditable</span>
          </div>
        </div>
      </div>
    </section>
  );
}
