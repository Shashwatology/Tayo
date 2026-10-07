"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { HeroProductVisual } from "./HeroProductVisual";
import { ArrowRight, Play } from "lucide-react";
import { FadeIn } from "@/components/motion/MotionPrimitives";

export function Hero() {
  return (
    <section className="relative pt-10 sm:pt-16 pb-16 px-4 sm:px-6">
      <div className="max-w-[1180px] mx-auto text-center flex flex-col items-center">
        {/* Eyebrow */}
        <FadeIn delay={0.05}>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[#E7E4DC] shadow-[0_1px_2px_rgba(0,0,0,0.02)] mb-6">
            <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB]" />
            <span className="type-meta text-[#6B6B67]">
              YOUR NEXT MOVE
            </span>
          </div>
        </FadeIn>

        {/* Constrained Headline */}
        <FadeIn delay={0.15}>
          <h1 className="type-display-xl text-[#111111] mx-auto">
            From potential <br className="hidden sm:inline" />
            <span className="relative inline-block">
              to opportunity.
              <span className="absolute left-0 bottom-1 sm:bottom-2 w-full h-[2.5px] bg-[#2563EB]/25 rounded-full -z-0" />
            </span>
          </h1>
        </FadeIn>

        {/* Constrained Subcopy */}
        <FadeIn delay={0.25}>
          <p className="mt-5 type-body-lg text-[#555555] mx-auto text-center">
            TAYO understands your profile, discovers relevant opportunities, explains what fits, and helps you take the next step.
          </p>
        </FadeIn>

        {/* Action Buttons */}
        <FadeIn delay={0.35}>
          <div className="mt-8 flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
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
              className="w-full sm:w-auto px-6 text-sm font-medium gap-2"
              asChild
            >
              <a href="#how-it-works">
                <Play className="w-3.5 h-3.5 fill-current" />
                See how it works
              </a>
            </Button>
          </div>
        </FadeIn>

        {/* Hero Visual Anchor: Realistic TAYO Workspace Engine */}
        <FadeIn delay={0.45} duration={0.8} className="w-full mt-12">
          <HeroProductVisual />
        </FadeIn>
      </div>
    </section>
  );
}
