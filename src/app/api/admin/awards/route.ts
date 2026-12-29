import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/security/csrf";
import { requireAdminApi, writeAuditLog } from "@/lib/security/auth-guard";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { awardUpsertSchema } from "@/lib/validation/tournament";

export async function POST(request: Request) {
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

  const parsed = awardUpsertSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid award selection." },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdmin();

  // Verify player belongs to the selected school registration & category
  const { data: reg } = await supabase
    .from("registrations")
    .select("id, category, schools(name)")
    .eq("id", parsed.data.registration_id)
    .maybeSingle();

  if (!reg || reg.category !== parsed.data.category) {
    return NextResponse.json(
      { error: "Selected school does not belong to this category." },
      { status: 400 }
    );
  }

  const { data: player } = await supabase
    .from("players")
    .select("id, name, registration_id")
    .eq("id", parsed.data.player_id)
    .eq("registration_id", parsed.data.registration_id)
    .maybeSingle();

  if (!player) {
    return NextResponse.json(
      { error: "Selected player does not belong to the chosen school." },
      { status: 400 }
    );
  }

  const { data: saved, error } = await supabase
    .from("tournament_awards")
    .upsert(
      {
        category: parsed.data.category,
        award_type: parsed.data.award_type,
        registration_id: parsed.data.registration_id,
        player_id: parsed.data.player_id,
        notes: parsed.data.notes ?? null,
      },
      { onConflict: "category,award_type" }
    )
    .select("*")
    .single();

  if (error) {
    return NextResponse.json(
      { error: "Failed to save tournament award." },
      { status: 500 }
    );
  }

  const schoolRel = reg.schools as { name?: string } | { name?: string }[] | null;
  const schoolName = Array.isArray(schoolRel)
    ? schoolRel[0]?.name
    : schoolRel?.name;

  await writeAuditLog({
    adminUserId: admin.id,
    action: "award.assigned",
    entityType: "award",
    entityId: saved.id,
    metadata: {
      category: parsed.data.category,
      award_type: parsed.data.award_type,
      player_name: player.name,
      school_name: schoolName ?? null,
    },
  });

  return NextResponse.json({ ok: true, award: saved });
}
