import * as React from "react"
import { cn } from "@/lib/utils"

const GlassPanel = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        "rounded-xl border border-white/10 bg-black/40 backdrop-blur-md shadow-sm",
        className
      )}
      {...props}
    />
  )
)
GlassPanel.displayName = "GlassPanel"

export { GlassPanel }
