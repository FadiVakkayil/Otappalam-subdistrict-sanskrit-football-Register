import { NextResponse } from "next/server";
import { z } from "zod";
import { verifySameOrigin } from "@/lib/security/csrf";
import { requireAdminApi, writeAuditLog } from "@/lib/security/auth-guard";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { derivePodiumFromMatches } from "@/lib/tournament/knockout";
import { categorySchema } from "@/lib/validation/registration";
import type { PublicMatchSummary } from "@/lib/types/database";

const publishSchema = z.object({
  category: categorySchema,
  publish: z.boolean(),
});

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

  const parsed = publishSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const { category, publish } = parsed.data;
  const supabase = getSupabaseAdmin();

  if (publish) {
    // Strictly block publishing incomplete or contradictory tournament results
    const { data: matchRows } = await supabase
      .from("matches")
      .select("*")
      .eq("category", category);

    const podium = derivePodiumFromMatches(
      category,
      (matchRows ?? []) as unknown as PublicMatchSummary[]
    );

    if (!podium.isComplete) {
      return NextResponse.json(
        {
          error:
            "Cannot publish incomplete tournament results: " +
            podium.issues.join(" "),
        },
        { status: 409 }
      );
    }

    const { data: awards } = await supabase
      .from("tournament_awards")
      .select("award_type")
      .eq("category", category);

    const awardSet = new Set((awards ?? []).map((a) => a.award_type));
    const missingAwards = (
      ["top_scorer", "best_player", "best_goalkeeper"] as const
    ).filter((type) => !awardSet.has(type));

    if (missingAwards.length > 0) {
      return NextResponse.json(
        {
          error: `Assign all individual awards before publishing (missing: ${missingAwards
            .map((a) => a.replaceAll("_", " "))
            .join(", ")}).`,
        },
        { status: 409 }
      );
    }
  }

  const updatePayload =
    category === "UP"
      ? { up_results_published: publish }
      : { hs_results_published: publish };

  const { error } = await supabase
    .from("tournament_settings")
    .update(updatePayload)
    .eq("id", 1);

  if (error) {
    return NextResponse.json(
      { error: "Failed to update publish status." },
      { status: 500 }
    );
  }

  await writeAuditLog({
    adminUserId: admin.id,
    action: publish ? "results.published" : "results.unpublished",
    entityType: "results",
    entityId: category,
    metadata: { category, publish },
  });

  return NextResponse.json({ ok: true, published: publish });
}
