import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import {
  RECEIPT_COOKIE,
  verifyReceiptCookieToken,
} from "@/lib/security/session";
import { getCurrentAdmin } from "@/lib/security/auth-guard";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getTournamentSettings } from "@/lib/supabase/queries";
import { PrintableReceipt } from "@/components/registration/printable-receipt";
import type { Player, TournamentCategory } from "@/lib/types/database";

export const dynamic = "force-dynamic";

export default async function RegistrationConfirmationPage({
  params,
}: {
  params: Promise<{ regNumber: string }>;
}) {
  const { regNumber: rawRegNumber } = await params;
  const regNumber = decodeURIComponent(rawRegNumber);

  // Prevent arbitrary receipt enumeration: must hold matching signed HttpOnly cookie OR be an admin
  const cookieStore = await cookies();
  const receipt = verifyReceiptCookieToken(cookieStore.get(RECEIPT_COOKIE)?.value);
  const hasCookieAccess =
    receipt?.registrationNumbers.includes(regNumber) ?? false;

  if (!hasCookieAccess) {
    const admin = await getCurrentAdmin();
    if (!admin) {
      redirect("/");
    }
  }

  const supabase = getSupabaseAdmin();
  const { settings } = await getTournamentSettings();

  const { data: reg, error } = await supabase
    .from("registrations")
    .select(
      "id, registration_number, category, escorting_teacher_name, escorting_teacher_phone, status, submitted_at, schools(name)"
    )
    .eq("registration_number", regNumber)
    .maybeSingle();

  if (error || !reg) {
    notFound();
  }

  const { data: players } = await supabase
    .from("players")
    .select("id, name, class, division, register_number, player_type, shirt_order")
    .eq("registration_id", reg.id)
    .order("player_type", { ascending: true })
    .order("shirt_order", { ascending: true });

  const schoolRel = reg.schools as { name?: string } | { name?: string }[] | null;
  const schoolName = Array.isArray(schoolRel)
    ? schoolRel[0]?.name ?? "School"
    : schoolRel?.name ?? "School";

  return (
    <PrintableReceipt
      data={{
        tournamentName: settings.tournament_name,
        tournamentYear: settings.tournament_year,
        registrationNumber: reg.registration_number,
        schoolName,
        category: reg.category as TournamentCategory,
        teacherName: reg.escorting_teacher_name,
        teacherPhone: reg.escorting_teacher_phone,
        submittedAt: reg.submitted_at,
        status: reg.status,
        players: (players ?? []) as Pick<
          Player,
          "id" | "name" | "class" | "division" | "register_number" | "player_type"
        >[],
      }}
    />
  );
}
