"use client";

import React from "react";
import { MotionConfig } from "framer-motion";
import { Toaster } from "sonner";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      {children}
      <Toaster
        position="top-center"
        richColors
        toastOptions={{
          style: {
            borderRadius: "14px",
            border: "1px solid #DCEAF7",
            boxShadow: "0 12px 32px -12px rgba(21, 43, 69, 0.22)",
          },
        }}
      />
    </MotionConfig>
  );
}
