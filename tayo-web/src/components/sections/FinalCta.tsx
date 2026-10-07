"use client";

import React from "react";
import { FadeIn } from "@/components/motion/MotionPrimitives";
import { Button } from "@/components/ui/button";
import { ArrowRight, Sparkles } from "lucide-react";

export function FinalCta() {
  return (
    <section className="py-24 px-4 sm:px-6">
      <div className="max-w-[1180px] mx-auto">
        <FadeIn>
          <div className="relative rounded-3xl bg-white border border-[#E7E4DC] p-8 sm:p-14 text-center overflow-hidden shadow-[0_8px_30px_rgba(0,0,0,0.02)]">
            <div className="relative z-10 max-w-2xl mx-auto space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#F8F7F3] border border-[#E7E4DC] type-meta text-[#6B6B67]">
                <Sparkles className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>Zero spam · 100% verified research opportunities</span>
              </div>

              <h2 className="type-display-md text-[#111111] leading-tight">
                Your next move is waiting. <br className="hidden sm:inline" />
                Let TAYO map it.
              </h2>

              <p className="type-body text-[#666666] max-w-xl mx-auto">
                Stop searching fragmented lists. Ingest your profile in two minutes and let our intelligence engine discover where your skills are most valued.
              </p>

              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                <Button
                  size="lg"
                  variant="primary"
                  className="w-full sm:w-auto px-7 text-sm font-semibold gap-2 shadow-xs"
                  asChild
                >
                  <a href="#get-started">
                    Get started free
                    <ArrowRight className="w-4 h-4" />
                  </a>
                </Button>
                <Button
                  size="lg"
                  variant="secondary"
                  className="w-full sm:w-auto px-6 text-sm font-medium"
                  asChild
                >
                  <a href="#how-it-works">
                    Explore the methodology
                  </a>
                </Button>
              </div>

              <div className="pt-4 type-meta text-[#6B6B67]">
                No credit card required · Free Scholar plan available
              </div>
            </div>
          </div>
        </FadeIn>
      </div>
    </section>
  );
}
