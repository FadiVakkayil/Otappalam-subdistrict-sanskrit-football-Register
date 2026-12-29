import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/security/auth-guard";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { MatchScorekeeperClient } from "@/components/admin/match-scorekeeper-client";
import type {
  MatchGoalRecord,
  MatchWithTeams,
  Player,
} from "@/lib/types/database";

export const dynamic = "force-dynamic";

export default async function AdminMatchDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdminPage();
  const { id } = await params;
  const supabase = getSupabaseAdmin();

  const { data: match, error } = await supabase
    .from("matches")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error || !match) {
    notFound();
  }

  const teamIds = [
    match.team_a_registration_id,
    match.team_b_registration_id,
  ].filter(Boolean) as string[];

  const [{ data: regs }, { data: players }, { data: goals }] = await Promise.all([
    teamIds.length > 0
      ? supabase
          .from("registrations")
          .select("id, registration_number, schools(name)")
          .in("id", teamIds)
      : Promise.resolve({ data: [] }),
    teamIds.length > 0
      ? supabase
          .from("players")
          .select("*")
          .in("registration_id", teamIds)
          .order("player_type", { ascending: true })
          .order("shirt_order", { ascending: true })
      : Promise.resolve({ data: [] }),
    supabase
      .from("match_goals")
      .select("*")
      .eq("match_id", id)
      .order("goal_minute", { ascending: true })
      .order("created_at", { ascending: true }),
  ]);

  const regInfo = new Map<string, { name: string; regNo: string }>();
  for (const r of regs ?? []) {
    const schoolRel = r.schools as { name?: string } | { name?: string }[] | null;
    const name = Array.isArray(schoolRel)
      ? schoolRel[0]?.name ?? "School"
      : schoolRel?.name ?? "School";
    regInfo.set(r.id, { name, regNo: r.registration_number });
  }

  const playerMap = new Map<string, Player>();
  for (const p of (players ?? []) as Player[]) {
    playerMap.set(p.id, p);
  }

  const teamAPlayers = ((players ?? []) as Player[]).filter(
    (p) => p.registration_id === match.team_a_registration_id
  );
  const teamBPlayers = ((players ?? []) as Player[]).filter(
    (p) => p.registration_id === match.team_b_registration_id
  );

  const enrichedMatch: MatchWithTeams = {
    ...match,
    team_a_name: match.team_a_registration_id
      ? regInfo.get(match.team_a_registration_id)?.name ?? null
      : null,
    team_a_reg_number: match.team_a_registration_id
      ? regInfo.get(match.team_a_registration_id)?.regNo ?? null
      : null,
    team_b_name: match.team_b_registration_id
      ? regInfo.get(match.team_b_registration_id)?.name ?? null
      : null,
    team_b_reg_number: match.team_b_registration_id
      ? regInfo.get(match.team_b_registration_id)?.regNo ?? null
      : null,
    winner_name: match.winner_registration_id
      ? regInfo.get(match.winner_registration_id)?.name ?? null
      : null,
  } as MatchWithTeams;

  const enrichedGoals: MatchGoalRecord[] = (goals ?? []).map((g) => {
    const pl = playerMap.get(g.player_id);
    return {
      ...g,
      player_name: pl?.name ?? "Player",
      player_class: pl?.class,
      player_division: pl?.division,
      school_name: regInfo.get(g.registration_id)?.name ?? "School",
    };
  });

  return (
    <MatchScorekeeperClient
      initialMatch={enrichedMatch}
      initialGoals={enrichedGoals}
      teamAPlayers={teamAPlayers}
      teamBPlayers={teamBPlayers}
    />
  );
}
