import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/security/auth-guard";
import { getTournamentSettings } from "@/lib/supabase/queries";
import { PitchWatermark } from "@/components/brand/pitch-watermark";
import { AdminLoginForm } from "@/components/admin/admin-login-form";

export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  const admin = await getCurrentAdmin();
  if (admin) {
    redirect("/admin");
  }
  const { settings } = await getTournamentSettings();

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-gradient-to-b from-[#EAF5FF] via-[#F7FBFF] to-white px-4 py-12">
      <PitchWatermark
        subtle
        className="pointer-events-none fixed inset-0 h-full w-full"
      />
      <div className="relative z-10 flex w-full justify-center">
        <AdminLoginForm tournamentName={settings.tournament_name} />
      </div>
    </main>
  );
}
