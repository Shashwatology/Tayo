"use client";

import React, { useState } from "react";
import { FadeIn } from "@/components/motion/MotionPrimitives";
import { Badge } from "@/components/ui/badge";
import {
  Compass,
  FileText,
  Mail,
} from "lucide-react";
import { cn } from "@/lib/utils";

type ViewId = "radar" | "tracker" | "outreach";

export function ProductWorkspaceDemo() {
  const [activeView, setActiveView] = useState<ViewId>("radar");

  const tabs: { id: ViewId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "radar", label: "Opportunity Radar", icon: Compass },
    { id: "tracker", label: "Application Pipeline", icon: FileText },
    { id: "outreach", label: "Outreach Synthesizer", icon: Mail },
  ];

  return (
    <section id="demo" className="py-24 px-4 sm:px-6">
      <div className="max-w-[1180px] mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <FadeIn>
            <span className="type-meta text-[#2563EB]">
              PRODUCT INTERFACE
            </span>
            <h2 className="type-display-md text-[#111111] mt-2">
              Software built for high-stakes decisions
            </h2>
            <p className="mt-3 type-body text-[#666666]">
              A calm, structured workspace that replaces chaotic spreadsheets and forgotten email threads with clarity.
            </p>
          </FadeIn>
        </div>

        {/* View Switcher Pills */}
        <div className="flex justify-center mb-8">
          <div className="inline-flex p-1 rounded-full bg-[#EFECE4] border border-[#E7E4DC]">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeView === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveView(tab.id)}
                  className={cn(
                    "flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium transition-all cursor-pointer",
                    isActive
                      ? "bg-white text-[#111111] shadow-xs font-semibold"
                      : "text-[#666666] hover:text-[#111111]"
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Interactive Workspace Container */}
        <div className="bg-white rounded-3xl border border-[#E7E4DC] p-6 sm:p-8 shadow-[0_4px_24px_rgba(0,0,0,0.03)] min-h-[420px]">
          {activeView === "radar" && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-[#E7E4DC] gap-2">
                <div>
                  <h4 className="type-heading-md text-[#111111]">
                    Live Matching Radar (3 Verified Calls)
                  </h4>
                  <p className="text-xs text-[#666666]">
                    Filtered for funded research positions with high mathematical overlap.
                  </p>
                </div>
                <Badge variant="cobalt">3 Open Calls</Badge>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  {
                    institution: "ETH Zürich · Computer Vision Lab",
                    role: "Visiting Research Fellow",
                    focus: "Neural Radiance & 3D Diffusion",
                    stipend: "CHF 2,500/mo",
                    score: "99% Fit",
                    deadline: "April 15",
                  },
                  {
                    institution: "Oxford University · OIMS Group",
                    role: "Robotics Perception Intern",
                    focus: "Spatial SLAM & State Estimation",
                    stipend: "£1,800/mo",
                    score: "94% Fit",
                    deadline: "April 28",
                  },
                  {
                    institution: "Mila · Montreal AI Institute",
                    role: "Generative Models Resident",
                    focus: "Equivariant Graph Networks",
                    stipend: "CAD 3,200/mo",
                    score: "91% Fit",
                    deadline: "May 02",
                  },
                ].map((item, i) => (
                  <div
                    key={i}
                    className="p-4 rounded-2xl bg-[#FCFBF8] border border-[#E7E4DC] hover:border-[#111111] transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs mb-2">
                        <span className="type-meta text-[#6B6B67] truncate">
                          {item.institution}
                        </span>
                        <span className="font-mono font-bold text-[#2563EB]">
                          {item.score}
                        </span>
                      </div>
                      <h5 className="font-bold text-sm text-[#111111]">
                        {item.role}
                      </h5>
                      <p className="text-xs text-[#666666] mt-1">
                        {item.focus}
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-[#EFECE4] flex items-center justify-between text-[11px] font-mono text-[#666666]">
                      <span>{item.stipend}</span>
                      <span className="text-[#6B6B67]">{item.deadline}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeView === "tracker" && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="flex items-center justify-between pb-3 border-b border-[#E7E4DC]">
                <div>
                  <h4 className="type-heading-md text-[#111111]">
                    Application Milestone Kanban
                  </h4>
                  <p className="text-xs text-[#666666]">
                    Track stage velocity, response latency, and interview scheduling.
                  </p>
                </div>
                <span className="type-meta text-[#6B6B67]">4 Active Pipelines</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                {[
                  {
                    stage: "Outreach Prepared",
                    count: "2",
                    items: ["Stanford Vision Lab", "CMU Robotics"],
                  },
                  {
                    stage: "Awaiting Reply",
                    count: "1",
                    items: ["EPFL VILAB (Sent 2d ago)"],
                  },
                  {
                    stage: "Interview Scheduled",
                    count: "1",
                    items: ["Max Planck Institute (Fri 14:00)"],
                  },
                  {
                    stage: "Offer Received",
                    count: "1",
                    items: ["IIT Bombay CSE Fellowship"],
                  },
                ].map((col, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-2xl bg-[#FCFBF8] border border-[#E7E4DC] flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between font-mono pb-2 border-b border-[#EFECE4]">
                        <span className="font-medium text-[#111111]">{col.stage}</span>
                        <span className="text-[#6B6B67]">{col.count}</span>
                      </div>
                      <div className="mt-3 space-y-2">
                        {col.items.map((it, i) => (
                          <div
                            key={i}
                            className="p-2.5 rounded-xl bg-white border border-[#E7E4DC] text-[11px] font-medium text-[#333333] shadow-2xs"
                          >
                            {it}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeView === "outreach" && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="flex items-center justify-between pb-3 border-b border-[#E7E4DC]">
                <div>
                  <h4 className="type-heading-md text-[#111111]">
                    Precision Research Memo Drafter
                  </h4>
                  <p className="text-xs text-[#666666]">
                    Tailored synthesis connecting your actual work to the professor&apos;s latest preprint.
                  </p>
                </div>
                <Badge variant="cobalt">Human-in-the-Loop</Badge>
              </div>

              <div className="rounded-2xl bg-[#FCFBF8] border border-[#E7E4DC] p-5 font-mono text-xs space-y-3">
                <div className="flex items-center gap-2 pb-2 border-b border-[#EFECE4] text-[#666666]">
                  <span className="font-semibold text-[#111111]">To:</span>
                  <span>prof.dupont@epfl.ch</span>
                  <span className="text-[#6B6B67] ml-auto text-[11px]">Subject: Research Inquiry: Neural Radiance Fields &amp; Real-time Acceleration</span>
                </div>
                <div className="text-[#444444] leading-relaxed space-y-2">
                  <p>Dear Professor Dupont,</p>
                  <p>
                    I recently read your lab&apos;s ICCV 2024 work on accelerating implicit neural representations via sparse voxel hashing. In my open-source project (<span className="text-[#2563EB]">fast-splat</span>), I developed custom CUDA rasterization kernels that reduced backward pass memory overhead by 34% on consumer GPUs.
                  </p>
                  <p>
                    Given your group&apos;s upcoming research direction in multimodal 3D reconstruction, I would welcome the opportunity to contribute as a visiting student researcher for Summer 2026.
                  </p>
                </div>
                <div className="pt-2 flex items-center justify-between text-[11px] text-[#6B6B67] border-t border-[#EFECE4]">
                  <span>Guardrail: TAYO never auto-sends without explicit confirmation.</span>
                  <span className="text-[#047857] font-semibold">100% Verified Context</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
