import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/security/csrf";
import { requireAdminApi } from "@/lib/security/auth-guard";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { goalCreateSchema } from "@/lib/validation/tournament";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string; goalId: string }> }
) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  const { admin, errorResponse } = await requireAdminApi([
    "super_admin",
    "admin",
    "scorekeeper",
  ]);
  if (errorResponse) return errorResponse;

  const { goalId } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = goalCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid goal details." },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdmin();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any).rpc("update_match_goal", {
    p_goal_id: goalId,
    p_registration_id: parsed.data.registration_id,
    p_player_id: parsed.data.player_id,
    p_goal_minute: parsed.data.goal_minute,
    p_admin_user_id: admin.id,
  });

  if (error) {
    const msg = error.message || "";
    if (msg.includes("PLAYER_NOT_IN_TEAM_SQUAD")) {
      return NextResponse.json(
        { error: "Selected player does not belong to the chosen team." },
        { status: 400 }
      );
    }
    if (msg.includes("MATCH_ALREADY_COMPLETED")) {
      return NextResponse.json(
        { error: "Cannot edit goals on a completed match." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Failed to update goal." },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, result: data });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string; goalId: string }> }
) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  const { admin, errorResponse } = await requireAdminApi([
    "super_admin",
    "admin",
    "scorekeeper",
  ]);
  if (errorResponse) return errorResponse;

  const { goalId } = await params;
  const supabase = getSupabaseAdmin();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any).rpc("delete_match_goal", {
    p_goal_id: goalId,
    p_admin_user_id: admin.id,
  });

  if (error) {
    const msg = error.message || "";
    if (msg.includes("MATCH_ALREADY_COMPLETED")) {
      return NextResponse.json(
        { error: "Cannot remove goals from a completed match." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Failed to remove goal." },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, result: data });
}
