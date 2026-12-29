import { requireAdminPage } from "@/lib/security/auth-guard";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getTournamentSettings } from "@/lib/supabase/queries";
import {
  AwardsManagerClient,
  type ScorerRankItem,
  type TeamWithPlayers,
} from "@/components/admin/awards-manager-client";
import type {
  PublicMatchSummary,
  TournamentAward,
  TournamentCategory,
} from "@/lib/types/database";

export const dynamic = "force-dynamic";

export default async function AdminResultsPage() {
  const admin = await requireAdminPage();
  const supabase = getSupabaseAdmin();
  const { settings } = await getTournamentSettings();

  const [
    { data: matches },
    { data: regs },
    { data: players },
    { data: goals },
    { data: awards },
  ] = await Promise.all([
    supabase.from("matches").select("*"),
    supabase
      .from("registrations")
      .select("id, category, status, schools(name)")
      .neq("status", "rejected"),
    supabase
      .from("players")
      .select("id, registration_id, name, class, division")
      .order("name", { ascending: true }),
    supabase.from("match_goals").select("match_id, registration_id, player_id"),
    supabase.from("tournament_awards").select("*"),
  ]);

  const regNameMap = new Map<string, string>();
  const regCatMap = new Map<string, TournamentCategory>();
  const playersByReg = new Map<
    string,
    Array<{ id: string; name: string; class: number; division: string }>
  >();

  for (const p of players ?? []) {
    const arr = playersByReg.get(p.registration_id) ?? [];
    arr.push({
      id: p.id,
      name: p.name,
      class: p.class,
      division: p.division,
    });
    playersByReg.set(p.registration_id, arr);
  }

  const teams: TeamWithPlayers[] = (regs ?? []).map((r) => {
    const schoolRel = r.schools as { name?: string } | { name?: string }[] | null;
    const schoolName = Array.isArray(schoolRel)
      ? schoolRel[0]?.name ?? "School"
      : schoolRel?.name ?? "School";
    regNameMap.set(r.id, schoolName);
    regCatMap.set(r.id, r.category as TournamentCategory);
    return {
      registrationId: r.id,
      schoolName,
      category: r.category as TournamentCategory,
      players: playersByReg.get(r.id) ?? [],
    };
  });

  const enrichedMatches = (matches ?? []).map((m) => ({
    ...m,
    team_a_name: m.team_a_registration_id
      ? regNameMap.get(m.team_a_registration_id) ?? null
      : null,
    team_b_name: m.team_b_registration_id
      ? regNameMap.get(m.team_b_registration_id) ?? null
      : null,
    winner_name: m.winner_registration_id
      ? regNameMap.get(m.winner_registration_id) ?? null
      : null,
  })) as Array<PublicMatchSummary & { category: TournamentCategory }>;

  // Compute Top Scorer leaderboard per category
  const matchCatMap = new Map<string, TournamentCategory>();
  for (const m of matches ?? []) {
    matchCatMap.set(m.id, m.category as TournamentCategory);
  }
  const playerObjMap = new Map<string, { name: string }>();
  for (const p of players ?? []) playerObjMap.set(p.id, { name: p.name });

  const scorerAgg = new Map<string, ScorerRankItem>();
  for (const g of goals ?? []) {
    const cat = matchCatMap.get(g.match_id) ?? regCatMap.get(g.registration_id);
    if (!cat) continue;
    const key = `${cat}:${g.player_id}`;
    const existing = scorerAgg.get(key);
    if (existing) {
      existing.goals += 1;
    } else {
      scorerAgg.set(key, {
        category: cat,
        playerId: g.player_id,
        playerName: playerObjMap.get(g.player_id)?.name ?? "Player",
        registrationId: g.registration_id,
        schoolName: regNameMap.get(g.registration_id) ?? "School",
        goals: 1,
      });
    }
  }

  const scorerRankings = Array.from(scorerAgg.values()).sort(
    (a, b) => b.goals - a.goals || a.playerName.localeCompare(b.playerName)
  );

  return (
    <AwardsManagerClient
      matches={enrichedMatches}
      teams={teams}
      scorerRankings={scorerRankings}
      initialAwards={(awards ?? []) as TournamentAward[]}
      initialPublished={{
        UP: settings.up_results_published,
        HS: settings.hs_results_published,
      }}
      adminRole={admin.role}
    />
  );
}
