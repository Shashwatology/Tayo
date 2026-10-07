import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors select-none",
  {
    variants: {
      variant: {
        default:
          "bg-[#F0EDE6] text-[#444444] border border-[#E7E4DC]",
        secondary:
          "bg-white text-[#666666] border border-[#E7E4DC] shadow-[0_1px_2px_rgba(0,0,0,0.02)]",
        cobalt:
          "bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]",
        emerald:
          "bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0]",
        amber:
          "bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]",
        outline:
          "text-[#666666] border border-[#E7E4DC]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
