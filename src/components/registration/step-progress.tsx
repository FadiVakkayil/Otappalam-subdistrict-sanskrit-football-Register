"use client";

import { Check } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

const STEPS = [
  { id: 1, label: "Access" },
  { id: 2, label: "Rules" },
  { id: 3, label: "Category" },
  { id: 4, label: "Squad" },
  { id: 5, label: "Review" },
] as const;

export function StepProgress({ currentStep }: { currentStep: number }) {
  const pct = Math.max(0, Math.min(100, ((currentStep - 1) / (STEPS.length - 1)) * 100));

  return (
    <nav aria-label="Registration progress" className="w-full no-print">
      <div className="relative mx-auto max-w-2xl">
        {/* Background rail */}
        <div className="absolute left-5 right-5 top-4 h-0.5 bg-line" aria-hidden="true" />
        {/* Animated fill rail */}
        <motion.div
          aria-hidden="true"
          className="absolute left-5 top-4 h-0.5 bg-brand-primary origin-left"
          initial={false}
          animate={{ width: `calc(${pct}% - ${pct > 0 ? 10 : 0}px)` }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        />

        <ol className="relative flex items-start justify-between">
          {STEPS.map((step) => {
            const done = step.id < currentStep;
            const active = step.id === currentStep;
            return (
              <li
                key={step.id}
                className="flex flex-col items-center gap-1.5"
                aria-current={active ? "step" : undefined}
              >
                <div
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-bold transition-colors",
                    done &&
                      "border-brand-primary bg-brand-primary text-white",
                    active &&
                      "border-brand-primary bg-surface text-brand-primary shadow-[0_0_0_4px_rgba(37,137,232,0.16)]",
                    !done && !active && "border-line-strong bg-surface text-ink-muted"
                  )}
                >
                  {done ? (
                    <Check className="h-4 w-4 stroke-[3]" aria-hidden="true" />
                  ) : (
                    step.id
                  )}
                </div>
                <span
                  className={cn(
                    "text-[11px] font-semibold tracking-tight sm:text-xs",
                    active ? "text-brand-primary" : done ? "text-ink" : "text-ink-muted"
                  )}
                >
                  {step.label}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}
