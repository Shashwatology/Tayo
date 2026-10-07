"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface LoadingLineProps {
  className?: string;
  delay?: number;
  duration?: number;
  active?: boolean;
}

export function LoadingLine({
  className,
  delay = 0,
  duration = 1.2,
  active = true,
}: LoadingLineProps) {
  return (
    <div
      className={cn(
        "h-[1.5px] w-full bg-border origin-left relative overflow-hidden rounded-full",
        className
      )}
    >
      {active && (
        <>
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration, delay, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0 bg-[#111111] origin-left"
          />
          <motion.div
            initial={{ left: "-10%", opacity: 0 }}
            animate={{ left: "100%", opacity: [0, 1, 1, 0] }}
            transition={{
              duration: duration * 1.2,
              delay,
              ease: "easeInOut",
              repeat: Infinity,
              repeatDelay: 1.5,
            }}
            className="absolute top-1/2 -translate-y-1/2 w-8 h-[2px] bg-gradient-to-r from-transparent via-[#2563EB] to-transparent"
          />
        </>
      )}
    </div>
  );
}
