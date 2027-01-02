import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/security/auth-guard";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getTournamentSettings } from "@/lib/supabase/queries";
import {
  buildFixturePdf,
  type FixturePdfMatch,
} from "@/lib/tournament/fixture-pdf";
import type { TournamentCategory } from "@/lib/types/database";

export async function GET(request: Request) {
  const { errorResponse } = await requireAdminApi([
    "super_admin",
    "admin",
    "scorekeeper",
  ]);
  if (errorResponse) return errorResponse;

  const url = new URL(request.url);
  const category = url.searchParams.get("category");
  if (category !== "UP" && category !== "HS") {
    return NextResponse.json(
      { error: "Specify category=UP or category=HS." },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdmin();
  const [{ settings }, { data: regs }, { data: matches, error }] =
    await Promise.all([
      getTournamentSettings(),
      supabase
        .from("registrations")
        .select("id, schools(name)")
        .eq("category", category),
      supabase
        .from("matches")
        .select("*")
        .eq("category", category)
        .order("round_number", { ascending: true })
        .order("bracket_position", { ascending: true }),
    ]);

  if (error) {
    return NextResponse.json(
      { error: "Failed to load fixtures for PDF generation." },
      { status: 500 }
    );
  }

  if (!matches || matches.length === 0) {
    return NextResponse.json(
      { error: `No ${category} fixtures have been generated yet.` },
      { status: 404 }
    );
  }

  const regNameMap = new Map<string, string>();
  for (const r of regs ?? []) {
    const rel = r.schools as { name?: string } | { name?: string }[] | null;
    const name = Array.isArray(rel) ? rel[0]?.name : rel?.name;
    if (name) regNameMap.set(r.id, name);
  }

  const pdfMatches: FixturePdfMatch[] = matches.map((m) => ({
    id: m.id,
    category: m.category as TournamentCategory,
    round_number: m.round_number,
    round_label: m.round_label,
    match_number: m.match_number,
    bracket_position: m.bracket_position,
    match_stage: m.match_stage,
    status: m.status,
    team_a_registration_id: m.team_a_registration_id,
    team_a_name: m.team_a_registration_id
      ? regNameMap.get(m.team_a_registration_id) ?? null
      : null,
    team_b_registration_id: m.team_b_registration_id,
    team_b_name: m.team_b_registration_id
      ? regNameMap.get(m.team_b_registration_id) ?? null
      : null,
    team_a_score: m.team_a_score,
    team_b_score: m.team_b_score,
    team_a_penalties: m.team_a_penalties,
    team_b_penalties: m.team_b_penalties,
    winner_registration_id: m.winner_registration_id,
    winner_name: m.winner_registration_id
      ? regNameMap.get(m.winner_registration_id) ?? null
      : null,
    next_match_id: m.next_match_id,
    next_match_slot: m.next_match_slot as "a" | "b" | null,
    loser_next_match_id: m.loser_next_match_id,
    loser_next_match_slot: m.loser_next_match_slot as "a" | "b" | null,
  }));

  try {
    const bytes = await buildFixturePdf({
      category,
      tournamentName: settings.tournament_name,
      tournamentYear: settings.tournament_year,
      matches: pdfMatches,
    });

    const filename = `sanskrit-football-${category.toLowerCase()}-fixtures-${settings.tournament_year}.pdf`;
    return new NextResponse(Buffer.from(bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Could not generate fixture PDF." },
      { status: 500 }
    );
  }
}
