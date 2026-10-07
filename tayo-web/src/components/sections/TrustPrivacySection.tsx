"use client";

import React from "react";
import { FadeIn } from "@/components/motion/MotionPrimitives";
import { ShieldCheck, UserCheck, Eye, Lock } from "lucide-react";

export function TrustPrivacySection() {
  const guarantees = [
    {
      icon: UserCheck,
      title: "Strict Human-in-the-Loop",
      description:
        "TAYO never auto-sends emails or submits applications autonomously. Every draft, recipient, and timing requires your explicit review and confirmation.",
    },
    {
      icon: Eye,
      title: "Deterministic & Grounded",
      description:
        "No hallucinated lab positions or fake deadlines. Every opportunity is cross-verified against official institutional websites, funding grants, or faculty posts.",
    },
    {
      icon: ShieldCheck,
      title: "Anti-Spam Engineering",
      description:
        "We reject high-volume spray-and-pray tactics. TAYO encourages high-signal, deeply researched connections that professors actually respect and answer.",
    },
    {
      icon: Lock,
      title: "Zero Model Training on Your IP",
      description:
        "Your unpublished research ideas, draft preprints, and personal academic records remain confidential and are never used to train public foundation models.",
    },
  ];

  return (
    <section id="trust" className="py-24 px-4 sm:px-6 bg-[#FCFBF8] border-y border-[#E7E4DC]">
      <div className="max-w-[1180px] mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <FadeIn>
            <span className="type-meta text-[#047857]">
              RESPONSIBLE INTELLIGENCE
            </span>
            <h2 className="type-display-md text-[#111111] mt-2">
              Trust, privacy, and full user sovereignty
            </h2>
            <p className="mt-3 type-body text-[#666666]">
              Designed from first principles to empower researchers and students ethically — without spam or compromised credibility.
            </p>
          </FadeIn>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {guarantees.map((g) => {
            const Icon = g.icon;
            return (
              <div
                key={g.title}
                className="bg-white rounded-2xl border border-[#E7E4DC] p-6 shadow-xs flex flex-col justify-between"
              >
                <div>
                  <div className="w-8 h-8 rounded-lg bg-[#F8F7F3] border border-[#E7E4DC] flex items-center justify-center text-[#111111] mb-4">
                    <Icon className="w-4 h-4" />
                  </div>
                  <h3 className="type-heading-md text-[#111111]">
                    {g.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#666666] mt-2 leading-relaxed">
                    {g.description}
                  </p>
                </div>
                <div className="mt-5 pt-3 border-t border-[#EFECE4] type-meta text-[10px] text-[#047857] flex items-center gap-1.5 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#047857]" />
                  <span>Enforced by policy</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
