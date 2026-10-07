"use client";

import React, { useState } from "react";
import { FadeIn } from "@/components/motion/MotionPrimitives";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const faqs = [
    {
      q: "How is TAYO different from LinkedIn, Indeed, or Handshake?",
      a: "Commercial job boards cater to corporate mass-recruitment using keyword regex filters. TAYO is designed specifically for academic labs, research fellowships, and high-depth engineering opportunities. We understand actual research papers, code repositories, and mathematical background, matching you based on technical trajectory rather than job titles.",
    },
    {
      q: "Does TAYO send cold emails automatically on my behalf?",
      a: "Never. We believe automated mass-emailing degrades your reputation and clutters professors' inboxes. TAYO acts as your research intelligence partner: it drafts highly targeted, publication-specific memos and recommends optimal timing, but requires your explicit review and confirmation before anything is sent.",
    },
    {
      q: "How does TAYO analyze my profile and projects?",
      a: "You provide your GitHub username, academic CV, paper links (arXiv/OpenReview), or summary of coursework. TAYO's agents parse repository structure, commit patterns, mathematical concepts, and library usage (e.g. PyTorch, CUDA, JAX) to construct a comprehensive competency map.",
    },
    {
      q: "What types of opportunities are indexed in TAYO?",
      a: "TAYO indexes research internships, summer fellowships, lab visiting scholar posts, competitive PhD openings, and deep-tech startup R&D roles across North America, Europe, Asia, and remote institutes.",
    },
    {
      q: "Can I use TAYO if I am an undergraduate without published papers?",
      a: "Yes. Many of our users are undergraduates seeking their first formal research position. TAYO highlights your strong coursework foundations, personal coding implementations, and relevant seminar projects to match you with professors eager for motivated, capable students.",
    },
    {
      q: "Is my personal data or unpublished research protected?",
      a: "Strictly. Your data is isolated in your private workspace. We never sell your data, nor do we train public AI models on your code, papers, or correspondence.",
    },
  ];

  return (
    <section className="py-24 px-4 sm:px-6 bg-[#FCFBF8] border-t border-[#E7E4DC]">
      <div className="max-w-[840px] mx-auto">
        <div className="text-center mb-16">
          <FadeIn>
            <span className="type-meta text-[#6B6B67]">
              CLARITY
            </span>
            <h2 className="type-display-md text-[#111111] mt-2">
              Frequently asked questions
            </h2>
            <p className="mt-3 type-body text-[#666666]">
              Everything you need to know about TAYO&apos;s methodology, intelligence, and privacy.
            </p>
          </FadeIn>
        </div>

        {/* Accordion List */}
        <div className="space-y-3">
          {faqs.map((faq, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div
                key={idx}
                className="bg-white rounded-2xl border border-[#E7E4DC] overflow-hidden transition-colors"
              >
                <button
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="w-full p-5 text-left flex items-center justify-between gap-4 cursor-pointer focus:outline-none focus-visible:bg-black/5"
                  aria-expanded={isOpen}
                >
                  <span className="text-sm sm:text-base font-semibold text-[#111111]">
                    {faq.q}
                  </span>
                  <ChevronDown
                    className={cn(
                      "w-4 h-4 text-[#6B6B67] shrink-0 transition-transform duration-200",
                      isOpen && "rotate-180 text-[#111111]"
                    )}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-5 pt-0 text-xs sm:text-sm text-[#555555] leading-relaxed border-t border-[#EFECE4] mt-1 pt-3 animate-in fade-in duration-200">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
