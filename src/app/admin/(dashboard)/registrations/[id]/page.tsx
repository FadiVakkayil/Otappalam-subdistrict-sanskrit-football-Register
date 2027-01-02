import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/security/auth-guard";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getTournamentSettings } from "@/lib/supabase/queries";
import { RegistrationDetailClient } from "@/components/admin/registration-detail-client";
import type {
  PaymentStatus,
  Player,
  RegistrationStatus,
  TournamentCategory,
} from "@/lib/types/database";

export const dynamic = "force-dynamic";

export default async function AdminRegistrationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const admin = await requireAdminPage();
  const { id } = await params;
  const supabase = getSupabaseAdmin();
  const { settings } = await getTournamentSettings();

  const { data: reg, error } = await supabase
    .from("registrations")
    .select("*, schools(name)")
    .eq("id", id)
    .maybeSingle();

  if (error || !reg) {
    notFound();
  }

  const { data: players } = await supabase
    .from("players")
    .select("*")
    .eq("registration_id", id)
    .order("player_type", { ascending: true })
    .order("shirt_order", { ascending: true });

  const schoolRel = reg.schools as { name?: string } | { name?: string }[] | null;
  const schoolName = Array.isArray(schoolRel)
    ? schoolRel[0]?.name ?? "School"
    : schoolRel?.name ?? "School";

  return (
    <RegistrationDetailClient
      adminRole={admin.role}
      data={{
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
        paymentTrackingReady: "payment_status" in reg,
        tournamentName: settings.tournament_name,
        tournamentYear: settings.tournament_year,
        players: (players ?? []) as Player[],
      }}
    />
  );
}
