import { requireAdminPage } from "@/lib/security/auth-guard";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  FixtureGeneratorClient,
  type EligibleTeamItem,
} from "@/components/admin/fixture-generator-client";
import type {
  MatchWithTeams,
  RegistrationStatus,
  TournamentCategory,
} from "@/lib/types/database";

export const dynamic = "force-dynamic";

export default async function AdminFixturesPage() {
  const admin = await requireAdminPage();
  const supabase = getSupabaseAdmin();

  const [{ data: registrations }, { data: matches }] = await Promise.all([
    supabase
      .from("registrations")
      .select("id, registration_number, category, status, schools(name)")
      .in("status", ["approved", "pending"])
      .order("submitted_at", { ascending: true }),
    supabase
      .from("matches")
      .select("*")
      .order("category", { ascending: true })
      .order("round_number", { ascending: true })
      .order("bracket_position", { ascending: true }),
  ]);

  const regMap = new Map<string, { name: string; regNo: string }>();
  const teams: EligibleTeamItem[] = (registrations ?? []).map((r) => {
    const schoolRel = r.schools as { name?: string } | { name?: string }[] | null;
    const schoolName = Array.isArray(schoolRel)
      ? schoolRel[0]?.name ?? "School"
      : schoolRel?.name ?? "School";
    regMap.set(r.id, { name: schoolName, regNo: r.registration_number });
    return {
      registrationId: r.id,
      registrationNumber: r.registration_number,
      schoolName,
      category: r.category as TournamentCategory,
      status: r.status as RegistrationStatus,
    };
  });

  const savedMatches: MatchWithTeams[] = (matches ?? []).map((m) => ({
    ...m,
    team_a_name: m.team_a_registration_id
      ? regMap.get(m.team_a_registration_id)?.name ?? null
      : null,
    team_a_reg_number: m.team_a_registration_id
      ? regMap.get(m.team_a_registration_id)?.regNo ?? null
      : null,
    team_b_name: m.team_b_registration_id
      ? regMap.get(m.team_b_registration_id)?.name ?? null
      : null,
    team_b_reg_number: m.team_b_registration_id
      ? regMap.get(m.team_b_registration_id)?.regNo ?? null
      : null,
    winner_name: m.winner_registration_id
      ? regMap.get(m.winner_registration_id)?.name ?? null
      : null,
  })) as MatchWithTeams[];

  return (
    <FixtureGeneratorClient
      teams={teams}
      savedMatches={savedMatches}
      adminRole={admin.role}
    />
  );
}
