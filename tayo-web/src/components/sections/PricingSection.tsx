"use client";

import React, { useState } from "react";
import { FadeIn } from "@/components/motion/MotionPrimitives";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check, ArrowRight } from "lucide-react";

export function PricingSection() {
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">("annual");

  const plans = [
    {
      name: "Scholar",
      price: "$0",
      cadence: "Free forever",
      description: "Essential intelligence for individual students starting their research or fellowship search.",
      highlight: false,
      features: [
        "GitHub & academic CV ingestion",
        "15 Verified opportunity matches / month",
        "Prerequisite & eligibility audit",
        "Basic deadline milestone calendar",
        "Community support & Discord access",
      ],
      cta: "Get started free",
      variant: "secondary" as const,
    },
    {
      name: "Fellow",
      price: billingCycle === "annual" ? "$14" : "$19",
      cadence: "per month, billed " + billingCycle,
      description: "Complete autonomous research intelligence for competitive lab applications and fellowships.",
      highlight: true,
      badge: "Recommended",
      features: [
        "Unlimited opportunity matches & live radar",
        "Continuous 24/7 background agent crawling",
        "Faculty publication citation analysis",
        "Personalized research outreach briefs",
        "Interview prep context & lab history briefing",
        "Priority support with response guarantee",
      ],
      cta: "Start 14-day free trial",
      variant: "primary" as const,
    },
    {
      name: "Lab & Institution",
      price: "Custom",
      cadence: "University license",
      description: "For principal investigators, research groups, and university departments seeking top student talent.",
      highlight: false,
      features: [
        "Direct verified lab listing distribution",
        "Inbound candidate competency screening",
        "Multi-mentor collaborative workspace",
        "Custom ATS / institutional SSO integration",
        "Dedicated academic partnership manager",
      ],
      cta: "Contact lab partnerships",
      variant: "secondary" as const,
    },
  ];

  return (
    <section id="pricing" className="py-24 px-4 sm:px-6">
      <div className="max-w-[1180px] mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <FadeIn>
            <span className="type-meta text-[#2563EB]">
              HONEST PRICING
            </span>
            <h2 className="type-display-md text-[#111111] mt-2">
              Invest in your trajectory
            </h2>
            <p className="mt-3 type-body text-[#666666]">
              Simple, transparent pricing. Free to get started, upgrade only when you need continuous autonomous search.
            </p>
          </FadeIn>

          {/* Billing Toggle */}
          <div className="mt-6 inline-flex items-center gap-2 p-1 rounded-full bg-[#EFECE4] border border-[#E7E4DC] text-xs">
            <button
              onClick={() => setBillingCycle("monthly")}
              className={`px-3 py-1.5 rounded-full transition-all cursor-pointer font-medium ${
                billingCycle === "monthly"
                  ? "bg-white text-[#111111] shadow-2xs font-semibold"
                  : "text-[#666666]"
              }`}
            >
              Monthly
            </button>
            <button
              onClick={() => setBillingCycle("annual")}
              className={`px-3 py-1.5 rounded-full transition-all cursor-pointer flex items-center gap-1.5 font-medium ${
                billingCycle === "annual"
                  ? "bg-white text-[#111111] shadow-2xs font-semibold"
                  : "text-[#666666]"
              }`}
            >
              <span>Annual</span>
              <span className="type-meta text-[10px] text-[#047857] bg-[#ECFDF5] px-1.5 py-0.2 rounded-full border border-[#A7F3D0]">
                Save 25%
              </span>
            </button>
          </div>
        </div>

        {/* Pricing Cards Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch">
          {plans.map((plan) => (
            <div
              key={plan.name}
              className={`rounded-3xl p-7 sm:p-9 flex flex-col justify-between transition-all ${
                plan.highlight
                  ? "bg-white border-2 border-[#111111] shadow-[0_8px_30px_rgba(0,0,0,0.06)] relative"
                  : "bg-white border border-[#E7E4DC] shadow-xs"
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="type-heading-lg text-[#111111]">
                    {plan.name}
                  </h3>
                  {plan.badge && (
                    <Badge variant="cobalt" className="type-meta text-[10px]">
                      {plan.badge}
                    </Badge>
                  )}
                </div>

                <div className="mt-5 flex items-baseline gap-1">
                  <span className="text-4xl font-extrabold tracking-tight text-[#111111]">
                    {plan.price}
                  </span>
                  <span className="type-meta text-[#6B6B67]">
                    /{plan.cadence}
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-[#666666] mt-3 leading-relaxed">
                  {plan.description}
                </p>

                <div className="h-[1px] bg-[#EFECE4] my-6" />

                <div className="space-y-3 text-xs">
                  <span className="type-meta text-[#6B6B67] block mb-2">
                    Included capabilities
                  </span>
                  {plan.features.map((feat) => (
                    <div key={feat} className="flex items-start gap-2.5 text-[#444444]">
                      <Check className="w-4 h-4 text-[#047857] shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-8 pt-4">
                <Button
                  variant={plan.variant}
                  className="w-full gap-2 text-sm font-semibold h-11"
                  asChild
                >
                  <a href="#get-started">
                    {plan.cta}
                    <ArrowRight className="w-4 h-4" />
                  </a>
                </Button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
