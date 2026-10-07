"use client";

import React from "react";
import { FadeIn } from "@/components/motion/MotionPrimitives";
import {
  BrainCircuit,
  Compass,
  FileCheck2,
  SendHorizontal,
  GitBranch,
  Search,
  CheckCircle2,
  CalendarDays,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

export function IntelligenceGrid() {
  return (
    <section id="intelligence" className="py-20 px-4 sm:px-6">
      <div className="max-w-[1180px] mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <FadeIn>
            <span className="text-[11px] font-mono uppercase tracking-[0.2em] font-semibold text-[#2563EB]">
              PRODUCT ARCHITECTURE
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#111111] mt-2">
              Four pillars of intelligent matching
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#666666]">
              Designed around how academic labs and premier technology institutions actually evaluate people.
            </p>
          </FadeIn>
        </div>

        {/* 2x2 Editorial Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Pillar 1: Understands You */}
          <FadeIn delay={0.1} className="bg-white rounded-3xl border border-[#E7E4DC] p-7 sm:p-9 shadow-[0_2px_12px_rgba(0,0,0,0.02)] flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-6">
                <div className="w-10 h-10 rounded-2xl bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] flex items-center justify-center">
                  <BrainCircuit className="w-5 h-5" />
                </div>
                <span className="text-xs font-mono font-medium text-[#8E8B82]">Pillar 01</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-bold text-[#111111] tracking-tight">
                TAYO Understands You
              </h3>
              <p className="text-sm text-[#666666] mt-2.5 leading-relaxed">
                We parse what you have actually built, not just keywords on a resume. TAYO indexes your repositories, paper preprints, mathematical rigor, and engineering velocity.
              </p>
            </div>

            {/* Micro visual snippet */}
            <div className="mt-6 rounded-2xl bg-[#FCFBF8] border border-[#E7E4DC] p-4 text-xs font-mono space-y-2">
              <div className="flex items-center justify-between text-[#8E8B82] pb-2 border-b border-[#EFECE4]">
                <div className="flex items-center gap-1.5">
                  <GitBranch className="w-3.5 h-3.5 text-[#2563EB]" />
                  <span>github.com/shashwat/nerf-accelerator</span>
                </div>
                <span className="text-[#047857]">Parsed</span>
              </div>
              <div className="text-[#333333]">
                <div>• Identified: Custom CUDA kernels for voxel hashing</div>
                <div>• Trajectory: Systems-level Computer Vision & 3D Synthesis</div>
              </div>
            </div>
          </FadeIn>

          {/* Pillar 2: Discovers */}
          <FadeIn delay={0.2} className="bg-white rounded-3xl border border-[#E7E4DC] p-7 sm:p-9 shadow-[0_2px_12px_rgba(0,0,0,0.02)] flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-6">
                <div className="w-10 h-10 rounded-2xl bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0] flex items-center justify-center">
                  <Compass className="w-5 h-5" />
                </div>
                <span className="text-xs font-mono font-medium text-[#8E8B82]">Pillar 02</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-bold text-[#111111] tracking-tight">
                TAYO Discovers
              </h3>
              <p className="text-sm text-[#666666] mt-2.5 leading-relaxed">
                Our autonomous agents continuously index faculty labs, departmental announcements, grant awards, and global fellowship calls that never make it to commercial job boards.
              </p>
            </div>

            {/* Micro visual snippet */}
            <div className="mt-6 rounded-2xl bg-[#FCFBF8] border border-[#E7E4DC] p-4 text-xs font-mono space-y-2">
              <div className="flex items-center justify-between text-[#8E8B82] pb-2 border-b border-[#EFECE4]">
                <div className="flex items-center gap-1.5">
                  <Search className="w-3.5 h-3.5 text-[#047857]" />
                  <span>Lab Radar: European Research Grants</span>
                </div>
                <Badge variant="emerald" className="text-[10px]">Verified Call</Badge>
              </div>
              <div className="text-[#333333]">
                <div>• Found: 14 new summer fellowships (Max Planck, INRIA, EPFL)</div>
                <div>• 6 with immediate funding openings under senior PIs</div>
              </div>
            </div>
          </FadeIn>

          {/* Pillar 3: Explains */}
          <FadeIn delay={0.3} className="bg-white rounded-3xl border border-[#E7E4DC] p-7 sm:p-9 shadow-[0_2px_12px_rgba(0,0,0,0.02)] flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-6">
                <div className="w-10 h-10 rounded-2xl bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A] flex items-center justify-center">
                  <FileCheck2 className="w-5 h-5" />
                </div>
                <span className="text-xs font-mono font-medium text-[#8E8B82]">Pillar 03</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-bold text-[#111111] tracking-tight">
                TAYO Explains
              </h3>
              <p className="text-sm text-[#666666] mt-2.5 leading-relaxed">
                No black-box mystery. For every match, TAYO breaks down the exact reasons: specific professor papers, required skill benchmarks, and prerequisites you already satisfy.
              </p>
            </div>

            {/* Micro visual snippet */}
            <div className="mt-6 rounded-2xl bg-[#FCFBF8] border border-[#E7E4DC] p-4 text-xs font-mono space-y-2">
              <div className="flex items-center justify-between text-[#8E8B82] pb-2 border-b border-[#EFECE4]">
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#B45309]" />
                  <span>Fit Breakdown: Alignment 98%</span>
                </div>
                <span className="text-[#111111] font-bold">Deterministic</span>
              </div>
              <div className="text-[#333333]">
                <div>• Primary overlap: Deep familiarity with NeRF implicit surfaces</div>
                <div>• Gap alert: Professor prefers applicants with C++ experience (You have 3 OSS repos)</div>
              </div>
            </div>
          </FadeIn>

          {/* Pillar 4: Helps You Act */}
          <FadeIn delay={0.4} className="bg-white rounded-3xl border border-[#E7E4DC] p-7 sm:p-9 shadow-[0_2px_12px_rgba(0,0,0,0.02)] flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-6">
                <div className="w-10 h-10 rounded-2xl bg-[#F5F3FF] text-[#6D28D9] border border-[#DDD6FE] flex items-center justify-center">
                  <SendHorizontal className="w-5 h-5" />
                </div>
                <span className="text-xs font-mono font-medium text-[#8E8B82]">Pillar 04</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-bold text-[#111111] tracking-tight">
                TAYO Helps You Act
              </h3>
              <p className="text-sm text-[#666666] mt-2.5 leading-relaxed">
                Turn insight into execution. Draft academic-grade research outreach letters citing current lab investigations, track deadlines, and maintain full human control over every send.
              </p>
            </div>

            {/* Micro visual snippet */}
            <div className="mt-6 rounded-2xl bg-[#FCFBF8] border border-[#E7E4DC] p-4 text-xs font-mono space-y-2">
              <div className="flex items-center justify-between text-[#8E8B82] pb-2 border-b border-[#EFECE4]">
                <div className="flex items-center gap-1.5">
                  <CalendarDays className="w-3.5 h-3.5 text-[#6D28D9]" />
                  <span>Outreach Dispatch: Prof. Dupont (EPFL)</span>
                </div>
                <span className="text-[#2563EB] font-bold">Review Ready</span>
              </div>
              <div className="text-[#333333]">
                <div>• Cites ICCV 2024 paper & connects your fast-splat benchmark</div>
                <div>• Scheduled for Tuesday 09:30 CET (Highest opening rate window)</div>
              </div>
            </div>
          </FadeIn>
        </div>
      </div>
    </section>
  );
}
