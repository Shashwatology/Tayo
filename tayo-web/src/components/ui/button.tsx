import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap text-sm font-medium transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/40 disabled:pointer-events-none disabled:opacity-50 select-none cursor-pointer active:scale-[0.97] motion-reduce:active:scale-100",
  {
    variants: {
      variant: {
        default:
          "bg-[#111111] text-white hover:bg-black/85 shadow-sm border border-black/10 rounded-full",
        primary:
          "bg-[#111111] text-white hover:bg-black/85 shadow-sm border border-black/10 rounded-full",
        secondary:
          "bg-[#FFFFFF] text-[#111111] hover:bg-[#F4F2EC] border border-[#E7E4DC] hover:border-[#D5D0C3] shadow-[0_1px_2px_rgba(0,0,0,0.03)] rounded-full",
        outline:
          "border border-[#E7E4DC] bg-transparent hover:bg-black/[0.03] text-[#111111] rounded-full",
        ghost:
          "hover:bg-black/[0.04] text-[#111111] rounded-full",
        cobalt:
          "bg-[#2563EB] text-white hover:bg-[#1D4ED8] shadow-sm rounded-full",
        link: "text-[#2563EB] underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-5 py-2",
        sm: "h-8 px-3.5 text-xs",
        lg: "h-11 px-6 text-sm font-medium",
        xl: "h-12 px-7 text-base font-medium",
        icon: "h-9 w-9 p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
