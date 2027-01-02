import { requireAdminPage } from "@/lib/security/auth-guard";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  RegistrationsTable,
  type MissingSchoolItem,
  type RegistrationRowItem,
} from "@/components/admin/registrations-table";
import type {
  PaymentStatus,
  RegistrationStatus,
  TournamentCategory,
} from "@/lib/types/database";

export const dynamic = "force-dynamic";

export default async function AdminRegistrationsPage() {
  const admin = await requireAdminPage();
  const supabase = getSupabaseAdmin();

  const [{ data }, { data: schools }] = await Promise.all([
    supabase
      .from("registrations")
      .select("*, schools(name), players(player_type)")
      .order("submitted_at", { ascending: false }),
    supabase
      .from("schools")
      .select("id, name, category, is_active")
      .eq("is_active", true)
      .order("category", { ascending: true })
      .order("name", { ascending: true }),
  ]);

  const paymentTrackingReady =
    !data || data.length === 0 ? true : "payment_status" in data[0];

  const activeRegKeys = new Set<string>();
  const rows: RegistrationRowItem[] = (data ?? []).map((reg) => {
    if (reg.status !== "rejected") {
      activeRegKeys.add(`${reg.category}:${reg.school_id}`);
    }
    const schoolRel = reg.schools as { name?: string } | { name?: string }[] | null;
    const schoolName = Array.isArray(schoolRel)
      ? schoolRel[0]?.name ?? "Unknown School"
      : schoolRel?.name ?? "Unknown School";
    const players = (reg.players ?? []) as Array<{ player_type: string }>;

    return {
      id: reg.id,
      registration_number: reg.registration_number,
      category: reg.category as TournamentCategory,
      school_name: schoolName,
      escorting_teacher_name: reg.escorting_teacher_name,
      escorting_teacher_phone: reg.escorting_teacher_phone,
      status: reg.status as RegistrationStatus,
      payment_status: (reg.payment_status === "paid"
        ? "paid"
        : "unpaid") as PaymentStatus,
      paid_at: reg.paid_at ?? null,
      submitted_at: reg.submitted_at,
      starting_count: players.filter((p) => p.player_type === "starting").length,
      substitute_count: players.filter((p) => p.player_type === "substitute").length,
    };
  });

  const missingSchools: MissingSchoolItem[] = (schools ?? [])
    .filter((s) => !activeRegKeys.has(`${s.category}:${s.id}`))
    .map((s) => ({
      id: s.id,
      name: s.name,
      category: s.category as TournamentCategory,
    }));

  return (
    <RegistrationsTable
      initialRows={rows}
      missingSchools={missingSchools}
      adminRole={admin.role}
      paymentTrackingReady={paymentTrackingReady}
    />
  );
}
