import React from "react";
import { cn } from "@/lib/utils";

/**
 * Refined geometric football + crest emblem for Sanskrit Football Tournament.
 */
export function BrandLogo({
  size = "md",
  className,
}: {
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const dims = {
    sm: "h-9 w-9 rounded-xl",
    md: "h-11 w-11 rounded-xl",
    lg: "h-16 w-16 rounded-2xl",
  }[size];

  const iconDims = {
    sm: "h-5 w-5",
    md: "h-6 w-6",
    lg: "h-9 w-9",
  }[size];

  return (
    <div
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center bg-gradient-to-br from-[#2589E8] via-[#2589E8] to-[#52A9F0] text-white shadow-[0_8px_22px_-8px_rgba(37,137,232,0.7)] ring-1 ring-white/30",
        dims,
        className
      )}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 36 36"
        fill="none"
        className={iconDims}
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle
          cx="18"
          cy="18"
          r="13.5"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeOpacity="0.95"
        />
        <polygon
          points="18,10.5 23.2,14.3 21.2,20.5 14.8,20.5 12.8,14.3"
          fill="currentColor"
          fillOpacity="0.92"
        />
        <path
          d="M18 10.5V4.8M23.2 14.3L29.2 12.2M21.2 20.5L25.4 26.8M14.8 20.5L10.6 26.8M12.8 14.3L6.8 12.2"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeOpacity="0.88"
        />
      </svg>
    </div>
  );
}
