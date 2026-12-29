import { requireAdminPage } from "@/lib/security/auth-guard";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getTournamentSettings } from "@/lib/supabase/queries";
import { SettingsClient } from "@/components/admin/settings-client";
import type { AdminUser, School } from "@/lib/types/database";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const admin = await requireAdminPage(["super_admin", "admin"]);
  const supabase = getSupabaseAdmin();
  const [{ settings }, { data: schools }, { data: admins }] = await Promise.all([
    getTournamentSettings(),
    supabase
      .from("schools")
      .select("*")
      .order("category", { ascending: true })
      .order("name", { ascending: true }),
    supabase
      .from("admin_users")
      .select("id, user_id, email, full_name, role, created_at")
      .order("created_at", { ascending: true }),
  ]);

  return (
    <SettingsClient
      initialSettings={settings}
      initialSchools={(schools ?? []) as School[]}
      initialAdmins={(admins ?? []) as AdminUser[]}
      currentAdmin={admin}
    />
  );
}
