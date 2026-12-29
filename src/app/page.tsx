import Link from "next/link";
import { ArrowRight, ShieldCheck, Trophy, Users, CalendarX2 } from "lucide-react";
import { getTournamentSettings } from "@/lib/supabase/queries";
import { BrandLogo } from "@/components/brand/brand-logo";
import { PitchWatermark } from "@/components/brand/pitch-watermark";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ML_COPY } from "@/lib/constants/malayalam";
import { SplashHeroMotion } from "@/components/registration/splash-hero-motion";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { settings } = await getTournamentSettings();
  const hasPublishedResults =
    settings.up_results_published || settings.hs_results_published;

  return (
    <main className="relative flex min-h-dvh flex-col overflow-hidden bg-gradient-to-b from-[#EAF5FF] via-[#F7FBFF] to-[#FFFFFF]">
      {/* Architectural football pitch chalk-line watermark */}
      <PitchWatermark className="pointer-events-none fixed inset-0 h-full w-full" />

      {/* Minimal top header */}
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
        <Link href="/" className="flex items-center gap-3">
          <BrandLogo size="sm" />
          <div className="hidden sm:block leading-tight">
            <p className="font-display text-sm font-extrabold tracking-tight text-ink">
              {settings.tournament_name}
            </p>
            <p className="text-xs font-medium text-ink-secondary">
              Season {settings.tournament_year}
            </p>
          </div>
        </Link>

        <nav className="flex items-center gap-2 sm:gap-3">
          {hasPublishedResults && (
            <Button asChild variant="secondary" size="sm">
              <Link href="/results">
                <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                Results
              </Link>
            </Button>
          )}
          <Button asChild variant="ghost" size="sm">
            <Link href="/admin/login">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Admin
            </Link>
          </Button>
        </nav>
      </header>

      {/* Center Splash Hero */}
      <section className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-5 pb-14 pt-6 text-center sm:px-8">
        <SplashHeroMotion>
          <div className="mb-6 flex justify-center">
            <BrandLogo size="lg" />
          </div>

          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-brand-soft bg-surface/90 px-4 py-1.5 shadow-sm backdrop-blur-sm">
            <span
              className={
                settings.registration_open
                  ? "h-2 w-2 rounded-full bg-success animate-pulse"
                  : "h-2 w-2 rounded-full bg-error"
              }
              aria-hidden="true"
            />
            <span className="text-xs font-semibold tracking-wide text-ink uppercase">
              {settings.registration_open
                ? `Registration Open · ${settings.tournament_year}`
                : "Registration Closed"}
            </span>
          </div>

          <h1 className="font-display text-4xl font-extrabold tracking-tight text-ink sm:text-5xl md:text-6xl leading-[1.1]">
            {settings.tournament_name}
          </h1>

          <h2 className="mt-3 font-display text-lg font-bold tracking-tight text-ink sm:text-xl md:text-2xl">
            Conducted by Sanskrit Teachers Association
          </h2>

          <p
            lang="ml"
            className="font-ml mt-3 text-lg font-semibold text-brand-primary sm:text-xl"
          >
            {ML_COPY.welcomeSubtitle}
          </p>

          <p className="mx-auto mt-3 max-w-xl text-base text-ink-secondary leading-relaxed">
            Welcome to the official digital registration portal for Upper Primary
            and High School Sanskrit football teams. Complete your squad entry
            in minutes and receive an instant printable confirmation.
          </p>

          {settings.registration_open ? (
            <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button asChild size="xl" className="w-full sm:w-auto min-w-[220px]">
                <Link href="/register/access">
                  Continue to Registration
                  <ArrowRight className="h-5 w-5" aria-hidden="true" />
                </Link>
              </Button>
              {hasPublishedResults && (
                <Button
                  asChild
                  size="xl"
                  variant="outline"
                  className="w-full sm:w-auto"
                >
                  <Link href="/results">
                    <Trophy className="h-5 w-5" aria-hidden="true" />
                    Tournament Results
                  </Link>
                </Button>
              )}
            </div>
          ) : (
            <div
              lang="ml"
              className="mx-auto mt-8 max-w-lg rounded-2xl border border-error/25 bg-surface/95 p-6 text-center shadow-[var(--shadow-card)]"
            >
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-error-tint text-error">
                <CalendarX2 className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="font-ml text-lg font-bold text-ink">
                {ML_COPY.registrationClosedTitle}
              </h2>
              <p className="font-ml mt-2 text-sm text-ink-secondary leading-relaxed">
                {ML_COPY.registrationClosedBody}
              </p>
              {hasPublishedResults && (
                <Button asChild className="mt-5" variant="secondary">
                  <Link href="/results">
                    <Trophy className="h-4 w-4" aria-hidden="true" />
                    View Tournament Results
                  </Link>
                </Button>
              )}
            </div>
          )}

          {/* Compact division summary */}
          <div className="mx-auto mt-12 grid w-full max-w-2xl grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-line bg-surface/90 p-4 text-left shadow-sm backdrop-blur-sm">
              <div className="flex items-center justify-between">
                <Badge variant="default">UP</Badge>
                <Users className="h-4 w-4 text-brand-primary" aria-hidden="true" />
              </div>
              <p className="mt-2.5 font-display text-sm font-bold text-ink">
                Upper Primary
              </p>
              <p className="text-xs text-ink-secondary">Classes 5, 6 &amp; 7</p>
            </div>
            <div className="rounded-2xl border border-line bg-surface/90 p-4 text-left shadow-sm backdrop-blur-sm">
              <div className="flex items-center justify-between">
                <Badge className="border-[#9CCCF8] bg-[#E0F0FF] text-[#175EA8]">
                  HS
                </Badge>
                <Users className="h-4 w-4 text-brand-primary" aria-hidden="true" />
              </div>
              <p className="mt-2.5 font-display text-sm font-bold text-ink">
                High School
              </p>
              <p className="text-xs text-ink-secondary">Classes 8, 9 &amp; 10</p>
            </div>
            <div className="rounded-2xl border border-line bg-surface/90 p-4 text-left shadow-sm backdrop-blur-sm">
              <div className="flex items-center justify-between">
                <Badge variant="success">Squad</Badge>
                <Trophy className="h-4 w-4 text-success" aria-hidden="true" />
              </div>
              <p className="mt-2.5 font-display text-sm font-bold text-ink">
                9 to 15 Players
              </p>
              <p className="text-xs text-ink-secondary">
                9 Starting + up to 6 Subs
              </p>
            </div>
          </div>
        </SplashHeroMotion>
      </section>

      <footer className="relative z-10 border-t border-line/70 bg-surface/70 py-4 text-center text-xs text-ink-secondary backdrop-blur-sm">
        {settings.tournament_name} · Official School Registration Portal
      </footer>
    </main>
  );
}
