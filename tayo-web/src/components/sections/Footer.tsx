"use client";

import React from "react";
import { Logo } from "@/components/brand/Logo";
import { BeaconDot } from "@/components/motion/MotionPrimitives";

export function Footer() {
  return (
    <footer className="border-t border-[#E7E4DC] bg-[#F8F7F3] pt-16 pb-12 px-4 sm:px-6 text-xs text-[#666666]">
      <div className="max-w-[1180px] mx-auto">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-8 pb-12 border-b border-[#E7E4DC]">
          {/* Brand Column */}
          <div className="col-span-2 space-y-4">
            <Logo variant="lockup" size="md" showTagline={true} />
            <p className="type-body-sm text-[#666666] max-w-sm">
              TAYO is the career and opportunity intelligence system for modern researchers, students, and institutions worldwide.
            </p>
            <div className="flex items-center gap-2 type-meta text-[11px] text-[#444444] pt-2">
              <BeaconDot status="verified" />
              <span>Matching Engine: Online (All nodes operational)</span>
            </div>
          </div>

          {/* Nav Column 1 */}
          <div className="space-y-3">
            <div className="type-meta text-[#111111] font-semibold">
              Product
            </div>
            <ul className="space-y-2">
              <li><a href="#product" className="hover:text-[#111111] transition-colors">Opportunity Radar</a></li>
              <li><a href="#demo" className="hover:text-[#111111] transition-colors">Application Pipeline</a></li>
              <li><a href="#demo" className="hover:text-[#111111] transition-colors">Research Drafter</a></li>
              <li><a href="#how-it-works" className="hover:text-[#111111] transition-colors">Candidate Matrix</a></li>
            </ul>
          </div>

          {/* Nav Column 2 */}
          <div className="space-y-3">
            <div className="type-meta text-[#111111] font-semibold">
              Intelligence
            </div>
            <ul className="space-y-2">
              <li><a href="#why-tayo" className="hover:text-[#111111] transition-colors">Why TAYO?</a></li>
              <li><a href="#why-tayo" className="hover:text-[#111111] transition-colors">Faculty Radar</a></li>
              <li><a href="#how-it-works" className="hover:text-[#111111] transition-colors">Verification Gates</a></li>
              <li><a href="#how-it-works" className="hover:text-[#111111] transition-colors">Deterministic Matching</a></li>
            </ul>
          </div>

          {/* Nav Column 3 */}
          <div className="space-y-3">
            <div className="type-meta text-[#111111] font-semibold">
              Trust &amp; Legal
            </div>
            <ul className="space-y-2">
              <li><a href="#trust" className="hover:text-[#111111] transition-colors">Anti-Spam Charter</a></li>
              <li><a href="#trust" className="hover:text-[#111111] transition-colors">Privacy &amp; Data Ethics</a></li>
              <li><a href="#trust" className="hover:text-[#111111] transition-colors">Human-in-the-Loop</a></li>
              <li><a href="#pricing" className="hover:text-[#111111] transition-colors">Institutional Licensing</a></li>
            </ul>
          </div>
        </div>

        {/* Bottom Sub-footer */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 type-meta text-[#6B6B67]">
          <div>
            © {new Date().getFullYear()} TAYO Inc. All rights reserved.
          </div>
          <div className="flex items-center gap-6">
            <span>Designed with intention</span>
            <span>·</span>
            <span>Light-first editorial experience</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
