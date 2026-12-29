import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/security/csrf";
import { requireAdminApi, writeAuditLog } from "@/lib/security/auth-guard";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { matchControlSchema } from "@/lib/validation/tournament";
import type { Database } from "@/lib/types/supabase";

export async function PATCH(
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
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = matchControlSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid match action." },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdmin();
  const { data: match, error: fetchErr } = await supabase
    .from("matches")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (fetchErr || !match) {
    return NextResponse.json({ error: "Match not found." }, { status: 404 });
  }

  if (match.status === "bye") {
    return NextResponse.json(
      { error: "BYE matches cannot be modified." },
      { status: 400 }
    );
  }

  const payload = parsed.data;
  let updateFields: Database["public"]["Tables"]["matches"]["Update"] = {};
  let auditAction = "match.updated";
  let metadata: Record<string, unknown> = {};

  if (payload.action === "start") {
    if (!match.team_a_registration_id || !match.team_b_registration_id) {
      return NextResponse.json(
        { error: "Both teams must be determined before starting this match." },
        { status: 400 }
      );
    }
    if (match.status === "completed") {
      return NextResponse.json(
        { error: "Completed matches cannot be restarted." },
        { status: 409 }
      );
    }
    updateFields = {
      status: "live",
      started_at: match.started_at || new Date().toISOString(),
      paused_at: null,
    };
    auditAction = "match.started";
  } else if (payload.action === "pause") {
    if (match.status !== "live") {
      return NextResponse.json(
        { error: "Only live matches can be paused." },
        { status: 400 }
      );
    }
    updateFields = { status: "paused", paused_at: new Date().toISOString() };
    auditAction = "match.paused";
  } else if (payload.action === "resume") {
    if (match.status !== "paused") {
      return NextResponse.json(
        { error: "Only paused matches can be resumed." },
        { status: 400 }
      );
    }
    updateFields = { status: "live", paused_at: null };
    auditAction = "match.resumed";
  } else if (payload.action === "schedule") {
    if (match.status === "completed") {
      return NextResponse.json(
        { error: "Completed matches cannot be rescheduled." },
        { status: 409 }
      );
    }
    updateFields = { scheduled_at: payload.scheduled_at };
    auditAction = "match.scheduled";
    metadata = { scheduled_at: payload.scheduled_at };
  } else if (payload.action === "override_score") {
    if (match.status === "completed") {
      return NextResponse.json(
        { error: "Cannot change score of a completed match." },
        { status: 409 }
      );
    }
    updateFields = {
      team_a_score: payload.team_a_score,
      team_b_score: payload.team_b_score,
      manual_score_override: true,
    };
    auditAction = "match.score_overridden";
    metadata = {
      previous_a: match.team_a_score,
      previous_b: match.team_b_score,
      new_a: payload.team_a_score,
      new_b: payload.team_b_score,
      reason: payload.reason,
    };
  }

  const { data: updated, error: updErr } = await supabase
    .from("matches")
    .update(updateFields)
    .eq("id", id)
    .select("*")
    .single();

  if (updErr) {
    return NextResponse.json(
      { error: "Failed to update match state." },
      { status: 500 }
    );
  }

  await writeAuditLog({
    adminUserId: admin.id,
    action: auditAction,
    entityType: "match",
    entityId: id,
    metadata,
  });

  return NextResponse.json({ ok: true, match: updated });
}
