import Link from "next/link";
import { ArrowLeft, SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PitchWatermark } from "@/components/brand/pitch-watermark";

export default function NotFound() {
  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-canvas px-4 py-16">
      <PitchWatermark
        subtle
        className="pointer-events-none absolute inset-0 h-full w-full"
      />
      <div className="relative z-10 max-w-md rounded-3xl border border-line bg-surface p-8 text-center shadow-[var(--shadow-card)]">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-tint text-brand-primary">
          <SearchX className="h-7 w-7" aria-hidden="true" />
        </div>
        <h1 className="font-display text-2xl font-bold text-ink">
          Page not found
        </h1>
        <p className="mt-2 text-sm text-ink-secondary leading-relaxed">
          The page you are looking for does not exist or may have been moved.
        </p>
        <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Button asChild>
            <Link href="/">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Home
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/results">View Results</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
