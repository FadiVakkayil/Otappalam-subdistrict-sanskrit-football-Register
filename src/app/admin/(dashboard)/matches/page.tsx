import { requireAdminPage } from "@/lib/security/auth-guard";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  MatchesListClient,
  type MatchListItem,
} from "@/components/admin/matches-list-client";
import type { MatchStatus, TournamentCategory } from "@/lib/types/database";

export const dynamic = "force-dynamic";

export default async function AdminMatchesListPage() {
  await requireAdminPage();
  const supabase = getSupabaseAdmin();

  const [{ data: matches }, { data: regs }] = await Promise.all([
    supabase
      .from("matches")
      .select("*")
      .neq("status", "bye")
      .order("round_number", { ascending: true })
      .order("bracket_position", { ascending: true }),
    supabase.from("registrations").select("id, schools(name)"),
  ]);

  const nameMap = new Map<string, string>();
  for (const r of regs ?? []) {
    const schoolRel = r.schools as { name?: string } | { name?: string }[] | null;
    const name = Array.isArray(schoolRel)
      ? schoolRel[0]?.name ?? "School"
      : schoolRel?.name ?? "School";
    nameMap.set(r.id, name);
  }

  const items: MatchListItem[] = (matches ?? []).map((m) => ({
    id: m.id,
    category: m.category as TournamentCategory,
    round_label: m.round_label,
    match_number: m.match_number,
    status: m.status as MatchStatus,
    team_a_name: m.team_a_registration_id
      ? nameMap.get(m.team_a_registration_id) ?? null
      : null,
    team_b_name: m.team_b_registration_id
      ? nameMap.get(m.team_b_registration_id) ?? null
      : null,
    team_a_score: m.team_a_score,
    team_b_score: m.team_b_score,
    team_a_penalties: m.team_a_penalties,
    team_b_penalties: m.team_b_penalties,
    ready: Boolean(m.team_a_registration_id && m.team_b_registration_id),
  }));

  return <MatchesListClient matches={items} />;
}
