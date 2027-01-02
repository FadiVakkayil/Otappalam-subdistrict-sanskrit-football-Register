import { NextResponse } from "next/server";
import { z } from "zod";
import { verifySameOrigin } from "@/lib/security/csrf";
import { requireAdminApi, writeAuditLog } from "@/lib/security/auth-guard";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { categorySchema } from "@/lib/validation/registration";

const sakkeerUpdateSchema = z.object({
  category: categorySchema,
  round1_matches: z
    .array(
      z.object({
        id: z.string().uuid(),
        team_a_registration_id: z.string().uuid().nullable(),
        team_b_registration_id: z.string().uuid().nullable(),
      })
    )
    .min(1)
    .max(64),
});

export async function PATCH(request: Request) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  const { admin, errorResponse } = await requireAdminApi([
    "super_admin",
    "admin",
  ]);
  if (errorResponse) return errorResponse;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = sakkeerUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid fixture edit payload." },
      { status: 400 }
    );
  }

  const { category, round1_matches: editedR1 } = parsed.data;
  const supabase = getSupabaseAdmin();

  const { data: existingMatches, error: fetchErr } = await supabase
    .from("matches")
    .select("*")
    .eq("category", category)
    .order("round_number", { ascending: true })
    .order("bracket_position", { ascending: true });

  if (fetchErr) {
    return NextResponse.json(
      { error: "Failed to load saved fixtures." },
      { status: 500 }
    );
  }

  if (!existingMatches || existingMatches.length === 0) {
    return NextResponse.json(
      { error: `No saved ${category} fixtures found to edit.` },
      { status: 404 }
    );
  }

  const hasStarted = existingMatches.some(
    (m) => m.status === "live" || m.status === "paused" || m.status === "completed"
  );
  if (hasStarted) {
    return NextResponse.json(
      {
        error:
          "Cannot edit fixtures after one or more matches have started or completed.",
      },
      { status: 409 }
    );
  }

  const dbR1 = existingMatches.filter((m) => m.round_number === 1);
  if (editedR1.length !== dbR1.length) {
    return NextResponse.json(
      { error: "Edit payload must include every Round 1 match." },
      { status: 400 }
    );
  }

  const dbR1Map = new Map(dbR1.map((m) => [m.id, m]));
  const seenTeams = new Set<string>();
  const allTeamIds: string[] = [];

  for (const row of editedR1) {
    if (!dbR1Map.has(row.id)) {
      return NextResponse.json(
        { error: "One or more match IDs do not belong to Round 1 of this category." },
        { status: 400 }
      );
    }
    if (!row.team_a_registration_id && !row.team_b_registration_id) {
      return NextResponse.json(
        { error: "A Round 1 match cannot have two BYEs / empty slots." },
        { status: 400 }
      );
    }
    for (const regId of [row.team_a_registration_id, row.team_b_registration_id]) {
      if (!regId) continue;
      if (seenTeams.has(regId)) {
        return NextResponse.json(
          { error: "A team cannot appear more than once in Round 1." },
          { status: 400 }
        );
      }
      seenTeams.add(regId);
      allTeamIds.push(regId);
    }
  }

  if (allTeamIds.length < 2) {
    return NextResponse.json(
      { error: "At least 2 teams are required in the bracket." },
      { status: 400 }
    );
  }

  // Verify every assigned registration belongs to this category and is not rejected
  const { data: validRegs, error: regErr } = await supabase
    .from("registrations")
    .select("id")
    .eq("category", category)
    .in("status", ["approved", "pending"])
    .in("id", allTeamIds);

  if (regErr) {
    return NextResponse.json(
      { error: "Could not verify assigned teams." },
      { status: 500 }
    );
  }

  if ((validRegs ?? []).length !== allTeamIds.length) {
    return NextResponse.json(
      {
        error:
          "One or more selected teams are not valid active registrations for this category.",
      },
      { status: 400 }
    );
  }

  // Build Round 2 slot updates strictly from Round 1 BYEs so links stay 100% consistent
  const round2Updates = new Map<
    string,
    { team_a_registration_id?: string | null; team_b_registration_id?: string | null }
  >();

  // Update Round 1 rows in place (preserves all match UUIDs, next_match_id, loser_next_match_id)
  for (const row of editedR1) {
    const dbMatch = dbR1Map.get(row.id)!;
    const isBye = Boolean(row.team_a_registration_id) !== Boolean(row.team_b_registration_id);
    const winnerId = isBye
      ? row.team_a_registration_id ?? row.team_b_registration_id
      : null;

    const { error: updErr } = await supabase
      .from("matches")
      .update({
        team_a_registration_id: row.team_a_registration_id,
        team_b_registration_id: row.team_b_registration_id,
        status: isBye ? "bye" : "scheduled",
        winner_registration_id: winnerId,
      })
      .eq("id", row.id)
      .eq("category", category);

    if (updErr) {
      return NextResponse.json(
        { error: "Failed to save Round 1 fixture update." },
        { status: 500 }
      );
    }

    if (dbMatch.next_match_id && dbMatch.next_match_slot) {
      const target = round2Updates.get(dbMatch.next_match_id) ?? {};
      if (dbMatch.next_match_slot === "a") {
        target.team_a_registration_id = isBye ? winnerId : null;
      } else {
        target.team_b_registration_id = isBye ? winnerId : null;
      }
      round2Updates.set(dbMatch.next_match_id, target);
    }
  }

  // Propagate Round 2 BYE advancements / clear old BYE advancements
  for (const [nextMatchId, patch] of round2Updates.entries()) {
    const { error: r2Err } = await supabase
      .from("matches")
      .update(patch)
      .eq("id", nextMatchId)
      .eq("category", category);

    if (r2Err) {
      return NextResponse.json(
        { error: "Failed to update Round 2 progression slots." },
        { status: 500 }
      );
    }
  }

  await writeAuditLog({
    adminUserId: admin.id,
    action: "fixtures.manual_edit",
    entityType: "bracket",
    entityId: category,
    metadata: {
      category,
      round1_matches_updated: editedR1.length,
      round2_matches_updated: round2Updates.size,
      route: "/admin/fixtures/sakkeer",
    },
  });

  return NextResponse.json({
    ok: true,
    updated_round1: editedR1.length,
    updated_round2: round2Updates.size,
  });
}
