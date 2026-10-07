"use client";

import React from "react";
import { FadeIn } from "@/components/motion/MotionPrimitives";
import { Split, MailX, AlertTriangle, HelpCircle } from "lucide-react";

export function ProblemSection() {
  const problems = [
    {
      num: "01",
      icon: Split,
      title: "Fragmented across 100+ disconnected systems",
      description:
        "High-impact research fellowships and lab openings rarely live on commercial job boards. They are buried inside university lab wikis, PDF circulars, and departmental email lists.",
      consequence: "High friction & missed discovery windows",
    },
    {
      num: "02",
      icon: MailX,
      title: "The cold email void",
      description:
        "Professors receive hundreds of generic cold emails every week. Without deep, verified research alignment citing specific lab investigations, outreach gets instantly deleted.",
      consequence: "97% of ungrounded cold inquiries go unanswered",
    },
    {
      num: "03",
      icon: AlertTriangle,
      title: "Hidden eligibility & prerequisite barriers",
      description:
        "Candidates invest weeks writing detailed proposals only to discover obscure institutional requirements, residency limitations, or unadvertised course prerequisites.",
      consequence: "Wasted effort on structurally ineligible positions",
    },
    {
      num: "04",
      icon: HelpCircle,
      title: "No clarity on 'Why me?'",
      description:
        "Conventional career websites match candidates based on superficial keyword frequency rather than the mathematical rigor and technical depth the research project demands.",
      consequence: "Zero actionable feedback loops for candidates",
    },
  ];

  return (
    <section className="py-24 px-4 sm:px-6">
      <div className="max-w-[1180px] mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <FadeIn>
            <span className="type-meta text-[#6B6B67]">
              THE BOTTLENECK
            </span>
            <h2 className="type-display-md text-[#111111] mt-2">
              Talent is universal. <br className="hidden sm:inline" />
              The bridge is broken.
            </h2>
            <p className="mt-3 type-body text-[#666666]">
              Students search across fragmented portals sending blind applications, while world-class laboratories struggle to identify genuinely qualified candidates.
            </p>
          </FadeIn>
        </div>

        {/* Editorial Divided List (De-cluttered, No Card-in-Card Fatigue) */}
        <div className="divide-y divide-[#E7E4DC] border-y border-[#E7E4DC]">
          {problems.map((prob) => {
            const Icon = prob.icon;
            return (
              <div
                key={prob.num}
                className="py-8 grid grid-cols-1 md:grid-cols-12 gap-6 items-start hover:bg-[#FCFBF8]/60 transition-colors px-2 sm:px-4 rounded-xl"
              >
                <div className="md:col-span-1 type-meta text-[#6B6B67] pt-1">
                  {prob.num}
                </div>

                <div className="md:col-span-4 flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-white border border-[#E7E4DC] flex items-center justify-center text-[#111111] shrink-0 mt-0.5">
                    <Icon className="w-4 h-4" />
                  </div>
                  <h3 className="type-heading-md text-[#111111]">
                    {prob.title}
                  </h3>
                </div>

                <div className="md:col-span-5 type-body text-[#555555]">
                  {prob.description}
                </div>

                <div className="md:col-span-2 type-meta text-[#B45309] text-right md:text-left pt-1">
                  {prob.consequence}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
