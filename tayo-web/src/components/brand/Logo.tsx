"use client";

import React from "react";
import { cn } from "@/lib/utils";

export interface LogoProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "mark" | "wordmark" | "lockup";
  size?: "sm" | "md" | "lg" | "xl";
  showTagline?: boolean;
}

export function Logo({
  variant = "lockup",
  size = "md",
  showTagline = false,
  className,
  ...props
}: LogoProps) {
  const sizeMap = {
    sm: { icon: "w-5 h-5", text: "text-base tracking-[0.14em]", lockup: "gap-2" },
    md: { icon: "w-7 h-7", text: "text-xl tracking-[0.16em]", lockup: "gap-2.5" },
    lg: { icon: "w-9 h-9", text: "text-2xl tracking-[0.18em]", lockup: "gap-3" },
    xl: { icon: "w-12 h-12", text: "text-3xl tracking-[0.2em]", lockup: "gap-3.5" },
  };

  const currentSize = sizeMap[size];

  const renderMark = () => (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={cn("text-foreground flex-shrink-0", currentSize.icon)}
      aria-hidden="true"
    >
      {/* TAYO Geometric Glyphs */}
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
  );

  const renderWordmark = () => (
    <span
      className={cn(
        "font-bold font-sans text-foreground select-none leading-none",
        currentSize.text
      )}
    >
      TAYO
    </span>
  );

  return (
    <div
      className={cn(
        "inline-flex items-center select-none group",
        currentSize.lockup,
        className
      )}
      {...props}
    >
      {variant === "mark" && renderMark()}
      {variant === "wordmark" && renderWordmark()}
      {variant === "lockup" && (
        <>
          {renderMark()}
          <div className="flex flex-col">
            {renderWordmark()}
            {showTagline && (
              <span className="text-[9px] font-mono uppercase tracking-[0.2em] text-[#666666] mt-0.5">
                Your Next Move
              </span>
            )}
          </div>
        </>
      )}
    </div>
  );
}
