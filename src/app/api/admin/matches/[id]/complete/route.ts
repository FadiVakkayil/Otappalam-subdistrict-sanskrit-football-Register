import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/security/csrf";
import { requireAdminApi } from "@/lib/security/auth-guard";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { completeMatchSchema } from "@/lib/validation/tournament";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  const { admin, errorResponse } = await requireAdminApi([
    "super_admin",
    "admin",
    "scorekeeper",
  ]);
  if (errorResponse) return errorResponse;

  const { id } = await params;
  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    // Allow empty JSON body when match isn't drawn
  }

  const parsed = completeMatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid penalty shootout scores." },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdmin();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any).rpc("complete_match", {
    p_match_id: id,
    p_team_a_penalties: parsed.data.team_a_penalties ?? null,
    p_team_b_penalties: parsed.data.team_b_penalties ?? null,
    p_admin_user_id: admin.id,
  });

  if (error) {
    const msg = error.message || "";
    if (msg.includes("DRAW_REQUIRES_PENALTIES")) {
      return NextResponse.json(
        {
          error:
            "This knockout match is drawn. Enter penalty shootout scores to determine the winner.",
          code: "DRAW_REQUIRES_PENALTIES",
        },
        { status: 400 }
      );
    }
    if (msg.includes("INVALID_PENALTY_SCORES")) {
      return NextResponse.json(
        {
          error:
            "Penalty shootout scores must be non-negative and cannot be tied.",
        },
        { status: 400 }
      );
    }
    if (msg.includes("MATCH_ALREADY_COMPLETED")) {
      return NextResponse.json(
        { error: "This match is already completed." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Failed to complete match." },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, result: data });
}
