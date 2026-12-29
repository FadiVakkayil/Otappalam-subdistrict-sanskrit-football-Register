import { requireAdminPage } from "@/lib/security/auth-guard";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getTournamentSettings } from "@/lib/supabase/queries";
import { AdminShell } from "@/components/admin/admin-shell";

export const dynamic = "force-dynamic";

export default async function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await requireAdminPage();
  const supabase = getSupabaseAdmin();

  const [{ settings }, { count: pendingCount }, { count: liveCount }, { count: totalCount }] =
    await Promise.all([
      getTournamentSettings(),
      supabase
        .from("registrations")
        .select("id", { count: "exact", head: true })
        .eq("status", "pending"),
      supabase
        .from("matches")
        .select("id", { count: "exact", head: true })
        .eq("status", "live"),
      supabase
        .from("registrations")
        .select("id", { count: "exact", head: true })
        .neq("status", "rejected"),
    ]);

  return (
    <AdminShell
      admin={admin}
      tournamentName={settings.tournament_name}
      registrationOpen={settings.registration_open}
      counts={{
        pendingRegistrations: pendingCount ?? 0,
        liveMatches: liveCount ?? 0,
        totalSchoolsRegistered: totalCount ?? 0,
      }}
    >
      {children}
    </AdminShell>
  );
}
