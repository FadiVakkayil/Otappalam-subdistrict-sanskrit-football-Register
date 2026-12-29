import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import {
  getPublicTournamentSummary,
  getTournamentSettings,
} from "@/lib/supabase/queries";
import { BrandLogo } from "@/components/brand/brand-logo";
import { PitchWatermark } from "@/components/brand/pitch-watermark";
import { Button } from "@/components/ui/button";
import { PublicResultsClient } from "@/components/results/public-results-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Official Tournament Results",
  description:
    "View published champions, runners-up, individual awards, and final knockout brackets for the Sanskrit Football Tournament.",
};

export default async function PublicResultsPage() {
  const [{ settings }, upSummary, hsSummary] = await Promise.all([
    getTournamentSettings(),
    getPublicTournamentSummary("UP"),
    getPublicTournamentSummary("HS"),
  ]);

  return (
    <div className="relative min-h-dvh bg-gradient-to-b from-[#EAF5FF] via-[#F7FBFF] to-white">
      <PitchWatermark
        subtle
        className="pointer-events-none fixed inset-0 h-full w-full"
      />

      <header className="relative z-10 border-b border-line/80 bg-surface/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <BrandLogo size="sm" />
            <span className="font-display text-sm font-extrabold text-ink">
              {settings.tournament_name}
            </span>
          </Link>
          <Button asChild variant="outline" size="sm">
            <Link href="/">
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Home
            </Link>
          </Button>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14 space-y-8">
        <div className="text-center space-y-2">
          <p className="text-xs font-bold uppercase tracking-widest text-brand-primary">
            Official Standings · {settings.tournament_year}
          </p>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            Tournament Results &amp; Honours
          </h1>
          <p className="mx-auto max-w-xl text-sm sm:text-base text-ink-secondary">
            Celebrating the champions, top scorers, and participating schools of
            the {settings.tournament_name}.
          </p>
        </div>

        <PublicResultsClient upSummary={upSummary} hsSummary={hsSummary} />
      </main>
    </div>
  );
}
