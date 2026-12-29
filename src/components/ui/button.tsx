"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer active:scale-[0.98]",
  {
    variants: {
      variant: {
        default:
          "bg-brand-primary text-white shadow-[0_6px_16px_-6px_rgba(37,137,232,0.55)] hover:bg-brand-hover",
        secondary:
          "bg-brand-tint text-brand-primary border border-line hover:bg-brand-soft hover:border-line-strong",
        outline:
          "border border-line-strong bg-surface text-ink hover:bg-surface-subtle hover:border-brand-secondary",
        ghost: "text-ink-secondary hover:bg-brand-tint hover:text-ink",
        destructive:
          "bg-error text-white shadow-[0_6px_16px_-6px_rgba(229,72,77,0.45)] hover:bg-[#cf393e]",
        success:
          "bg-success text-white shadow-[0_6px_16px_-6px_rgba(22,163,106,0.45)] hover:bg-[#128958]",
        link: "text-brand-primary underline-offset-4 hover:underline p-0 h-auto",
      },
      size: {
        default: "h-11 px-5 py-2.5",
        sm: "h-9 rounded-lg px-3.5 text-xs",
        lg: "h-12 rounded-xl px-7 text-base",
        xl: "h-14 rounded-2xl px-8 text-base",
        icon: "h-10 w-10",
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
