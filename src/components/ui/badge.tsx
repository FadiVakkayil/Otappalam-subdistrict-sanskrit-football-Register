import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap transition-colors",
  {
    variants: {
      variant: {
        default: "border-brand-soft bg-brand-tint text-brand-primary",
        neutral: "border-line bg-surface-subtle text-ink-secondary",
        success: "border-success/25 bg-success-tint text-[#0e7a4e]",
        warning: "border-warning/25 bg-warning-tint text-[#9a5504]",
        error: "border-error/25 bg-error-tint text-[#b92d32]",
        solid: "border-transparent bg-brand-primary text-white",
        live: "border-error/30 bg-error-tint text-[#b92d32]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
