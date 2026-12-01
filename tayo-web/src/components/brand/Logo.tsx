"use client";

import React from "react";
import { cn } from "@/lib/utils";

export interface LogoProps extends React.HTMLAttributes<HTMLDivElement> {
  /** "mark" is the old glyph alone. The other two are the wordmark: the site has one, and no lock-up. */
  variant?: "mark" | "wordmark" | "lockup";
  size?: "sm" | "md" | "lg" | "xl";
  showTagline?: boolean;
}

/**
 * The wordmark as the rest of the site draws it (home.module.css `.brand`):
 * "Tayo." in a serif, with the dot in orange. Each size is as tall as the
 * glyph that used to stand here, so the bars that hold it keep their height.
 */
export function Logo({
  variant = "lockup",
  size = "md",
  showTagline = false,
  className,
  ...props
}: LogoProps) {
  const sizeMap = {
    sm: { icon: "w-5 h-5", text: "text-[20px]" },
    md: { icon: "w-7 h-7", text: "text-[28px]" },
    lg: { icon: "w-9 h-9", text: "text-[36px]" },
    xl: { icon: "w-12 h-12", text: "text-[48px]" },
  };

  const currentSize = sizeMap[size];

  const renderMark = () => (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={cn("text-foreground flex-shrink-0", currentSize.icon)}
      aria-hidden="true"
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
  );

  const renderWordmark = () => (
    <span
      className={cn(
        "font-semibold text-foreground select-none leading-none",
        currentSize.text,
      )}
      style={{
        fontFamily: 'Georgia, "Times New Roman", serif',
        letterSpacing: "-0.09em",
      }}
    >
      Tayo
      <span style={{ marginLeft: "0.04em", color: "#e2603a" }}>.</span>
    </span>
  );

  return (
    <div
      className={cn("inline-flex flex-col select-none group", className)}
      {...props}
    >
      {variant === "mark" ? renderMark() : renderWordmark()}
      {variant !== "mark" && showTagline && (
        <span className="text-xs font-mono uppercase tracking-[0.2em] text-[#666666] mt-1.5">
          Your Next Move
        </span>
      )}
    </div>
  );
}
