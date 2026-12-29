import type { Metadata } from "next";
import Link from "next/link";
import { BrandLogo } from "@/components/brand/brand-logo";
import { PitchWatermark } from "@/components/brand/pitch-watermark";
import { RegistrationWizardProvider } from "@/components/registration/registration-wizard-context";
import { getTournamentSettings } from "@/lib/supabase/queries";

export const metadata: Metadata = {
  title: "School Registration",
  robots: { index: false, follow: false },
};

export default async function RegisterLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { settings } = await getTournamentSettings();

  return (
    <RegistrationWizardProvider>
      <div className="relative flex min-h-dvh flex-col bg-canvas">
        <PitchWatermark
          subtle
          className="pointer-events-none fixed inset-0 h-full w-full no-print"
        />

        <header className="sticky top-0 z-30 border-b border-line/80 bg-surface/85 backdrop-blur-md no-print">
          <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-4 sm:px-6">
            <Link href="/" className="flex items-center gap-2.5 min-w-0">
              <BrandLogo size="sm" />
              <div className="min-w-0 leading-tight">
                <p className="truncate font-display text-sm font-bold text-ink">
                  {settings.tournament_name}
                </p>
                <p className="font-ml truncate text-[11px] font-medium text-brand-primary">
                  സ്കൂൾ രജിസ്ട്രേഷൻ
                </p>
              </div>
            </Link>
            <span className="shrink-0 rounded-full border border-line bg-surface-subtle px-3 py-1 text-xs font-semibold text-ink-secondary">
              {settings.tournament_year}
            </span>
          </div>
        </header>

        <main className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-6 sm:px-6 sm:py-10">
          {children}
        </main>
      </div>
    </RegistrationWizardProvider>
  );
}
