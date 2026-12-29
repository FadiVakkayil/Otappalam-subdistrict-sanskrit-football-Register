"use client";

import { useEffect } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Intentionally avoid logging sensitive server data in browser console
    void error.digest;
  }, [error]);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-16">
      <div className="max-w-md rounded-3xl border border-line bg-surface p-8 text-center shadow-[var(--shadow-card)]">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-error-tint text-error">
          <AlertTriangle className="h-7 w-7" aria-hidden="true" />
        </div>
        <h1 className="font-display text-xl font-bold text-ink">
          Something went wrong
        </h1>
        <p className="mt-2 text-sm text-ink-secondary leading-relaxed">
          An unexpected error occurred while loading this page. Your saved data
          is safe — please try again.
        </p>
        <div className="mt-6 flex justify-center">
          <Button onClick={reset}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Try Again
          </Button>
        </div>
      </div>
    </main>
  );
}
