import React from "react";
import { cn } from "@/lib/utils";

/**
 * Architectural chalk-line football pitch watermark — our signature visual motif.
 */
export function PitchWatermark({
  className,
  subtle = false,
}: {
  className?: string;
  subtle?: boolean;
}) {
  const strokeColor = subtle ? "#DCEAF7" : "#C5E0FA";
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1200 640"
      fill="none"
      preserveAspectRatio="xMidYMid slice"
      className={cn(
        "pointer-events-none select-none",
        subtle ? "opacity-55" : "opacity-80",
        className
      )}
    >
      {/* Outer pitch frame */}
      <rect
        x="48"
        y="32"
        width="1104"
        height="576"
        rx="12"
        stroke={strokeColor}
        strokeWidth="1.5"
      />
      {/* Halfway line */}
      <line
        x1="600"
        y1="32"
        x2="600"
        y2="608"
        stroke={strokeColor}
        strokeWidth="1.5"
      />
      {/* Center circle */}
      <circle
        cx="600"
        cy="320"
        r="112"
        stroke={strokeColor}
        strokeWidth="1.5"
      />
      <circle
        cx="600"
        cy="320"
        r="5"
        fill="#65B7F3"
        fillOpacity="0.45"
      />
      {/* Left penalty area */}
      <rect
        x="48"
        y="156"
        width="172"
        height="328"
        stroke={strokeColor}
        strokeWidth="1.5"
      />
      <rect
        x="48"
        y="236"
        width="64"
        height="168"
        stroke={strokeColor}
        strokeWidth="1.5"
      />
      <path
        d="M 220 264 A 80 80 0 0 1 220 376"
        stroke={strokeColor}
        strokeWidth="1.5"
      />
      {/* Right penalty area */}
      <rect
        x="980"
        y="156"
        width="172"
        height="328"
        stroke={strokeColor}
        strokeWidth="1.5"
      />
      <rect
        x="1088"
        y="236"
        width="64"
        height="168"
        stroke={strokeColor}
        strokeWidth="1.5"
      />
      <path
        d="M 980 264 A 80 80 0 0 0 980 376"
        stroke={strokeColor}
        strokeWidth="1.5"
      />
      {/* Corner arcs */}
      <path d="M 48 56 A 24 24 0 0 0 72 32" stroke={strokeColor} strokeWidth="1.5" />
      <path d="M 1128 32 A 24 24 0 0 0 1152 56" stroke={strokeColor} strokeWidth="1.5" />
      <path d="M 48 584 A 24 24 0 0 1 72 608" stroke={strokeColor} strokeWidth="1.5" />
      <path d="M 1128 608 A 24 24 0 0 1 1152 584" stroke={strokeColor} strokeWidth="1.5" />
    </svg>
  );
}
