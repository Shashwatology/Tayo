"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface TayoLoaderProps {
  onComplete: () => void;
}

export const TayoLoader: React.FC<TayoLoaderProps> = ({ onComplete }) => {
  const [phase, setPhase] = useState<
    "blank" | "handwritten" | "resolving" | "line" | "settling" | "done"
  >("blank");
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    // Check prefers-reduced-motion
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) {
      const quickTimer = setTimeout(() => {
        setIsVisible(false);
        onComplete();
      }, 350);
      return () => clearTimeout(quickTimer);
    }

    // Sequence schedule according to Master Directive:
    // 0.0 - 0.25s: Blank canvas
    // 0.25 - 0.75s: Fine black stroke begins drawing
    const t1 = setTimeout(() => setPhase("handwritten"), 250);
    // 0.75 - 1.15s: Handwritten connects
    // 1.15 - 1.55s: Resolves into official TAYO wordmark
    const t2 = setTimeout(() => setPhase("resolving"), 1150);
    // 1.55 - 2.00s: Loading line expands 0% -> 100% with tiny point
    const t3 = setTimeout(() => setPhase("line"), 1550);
    // 2.00 - 2.35s: Line completes, mark settles
    const t4 = setTimeout(() => setPhase("settling"), 2000);
    // 2.35 - 2.50s: Smooth crossfade exit
    const t5 = setTimeout(() => {
      setIsVisible(false);
      setTimeout(onComplete, 350);
    }, 2350);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
      clearTimeout(t5);
    };
  }, [onComplete]);

  const handleSkip = () => {
    setIsVisible(false);
    onComplete();
  };

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.45, ease: [0.16, 1, 0.3, 1] } }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#F8F7F3] select-none cursor-pointer"
          onClick={handleSkip}
          role="status"
          aria-live="polite"
          aria-label="TAYO loading experience"
        >
          {/* Main Logo Reveal Stage Container */}
          <div className="relative flex flex-col items-center justify-center w-72 h-44">
            {/* Phase 1 & 2: Handwritten gesture (0.25s - 1.25s) */}
            <AnimatePresence>
              {(phase === "handwritten" || phase === "resolving") && (
                <motion.div
                  key="handwritten"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: phase === "resolving" ? 0.2 : 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.4, ease: "easeInOut" }}
                  className="absolute inset-0 flex items-center justify-center pointer-events-none"
                >
                  <svg
                    viewBox="0 0 240 120"
                    className="w-56 h-28 stroke-foreground"
                    fill="none"
                  >
                    {/* Cursive initial stroke (T) */}
                    <motion.path
                      d="M 50 45 C 75 35, 105 33, 130 34"
                      stroke="#111111"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.5, ease: [0.33, 1, 0.68, 1] }}
                    />
                    {/* Continuing stroke connecting Ta - y - o */}
                    <motion.path
                      d="M 90 35 C 86 58, 78 78, 72 88 C 70 94, 73 96, 82 92 C 94 86, 106 68, 114 68 C 120 68, 122 76, 120 84 C 118 90, 127 84, 137 70 C 140 65, 144 74, 142 84 C 138 100, 130 114, 124 118 C 120 121, 116 116, 128 96 C 134 86, 147 66, 160 66 C 170 66, 176 75, 170 85 C 164 93, 154 90, 156 78 C 158 68, 174 68, 182 72"
                      stroke="#111111"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.7, delay: 0.35, ease: [0.33, 1, 0.68, 1] }}
                    />
                  </svg>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Phase 3 & 4: Official Monochrome TAYO Wordmark (1.15s - 2.50s) */}
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{
                opacity: phase === "resolving" || phase === "line" || phase === "settling" ? 1 : 0,
                scale: phase === "settling" ? 1 : 0.98,
              }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="relative flex items-center gap-3.5"
            >
              {/* Official TAYO Mark */}
              <div className="w-8 h-8 text-[#111111] flex items-center justify-center">
                <svg
                  viewBox="0 0 48 48"
                  fill="none"
                  className="w-full h-full text-current"
                >
                  <path
                    d="M10 14H38"
                    stroke="currentColor"
                    strokeWidth="3.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M24 14V26L14 36"
                    stroke="currentColor"
                    strokeWidth="3.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M24 26L32.5 34.5"
                    stroke="currentColor"
                    strokeWidth="3.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx="34.5" cy="36.5" r="3.25" fill="currentColor" />
                </svg>
              </div>

              {/* Official TAYO Typography */}
              <div className="text-2xl font-bold tracking-[0.16em] text-[#111111]">
                TAYO
              </div>
            </motion.div>

            {/* Phase 4: Fine Loading Line & Progress Point (1.55s - 2.35s) */}
            <div className="relative w-44 h-[2px] mt-6 bg-[#E7E4DC] overflow-hidden rounded-full">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{
                  scaleX: phase === "line" || phase === "settling" ? 1 : 0,
                }}
                transition={{ duration: 0.65, ease: [0.65, 0, 0.35, 1] }}
                className="absolute inset-0 bg-[#111111] origin-left"
              />
              {/* Luminous cobalt signal point */}
              {(phase === "line" || phase === "settling") && (
                <motion.div
                  initial={{ left: "0%" }}
                  animate={{ left: "100%" }}
                  transition={{ duration: 0.65, ease: [0.65, 0, 0.35, 1] }}
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-[#2563EB] shadow-[0_0_8px_rgba(37,99,235,0.8)]"
                />
              )}
            </div>

            {/* Subtitle / Brand Arrival Anchor */}
            <motion.div
              initial={{ opacity: 0, y: 3 }}
              animate={{
                opacity: phase === "settling" ? 0.8 : 0,
                y: phase === "settling" ? 0 : 3,
              }}
              transition={{ duration: 0.35, ease: "easeOut" }}
              className="mt-3 text-[10px] uppercase font-mono tracking-[0.24em] text-[#666666]"
            >
              YOUR NEXT MOVE
            </motion.div>
          </div>

          {/* Discreet skip hint */}
          <div className="absolute bottom-8 text-[11px] font-mono text-[#8E8B82] opacity-50 tracking-wider">
            press or tap anywhere to skip
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
