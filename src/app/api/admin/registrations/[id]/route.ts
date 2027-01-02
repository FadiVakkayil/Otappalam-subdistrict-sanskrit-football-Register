import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/security/csrf";
import { requireAdminApi, writeAuditLog } from "@/lib/security/auth-guard";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import {
  createAdminRegistrationUpdateSchema,
  paymentStatusSchema,
  registrationStatusSchema,
} from "@/lib/validation/admin";
import type { TournamentCategory } from "@/lib/types/database";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireAdminApi();
  if (errorResponse) return errorResponse;

  const { id } = await params;
  const supabase = getSupabaseAdmin();

  const { data: reg, error } = await supabase
    .from("registrations")
    .select("*, schools(id, name, category)")
    .eq("id", id)
    .maybeSingle();

  if (error || !reg) {
    return NextResponse.json({ error: "Registration not found." }, { status: 404 });
  }

  const { data: players } = await supabase
    .from("players")
    .select("*")
    .eq("registration_id", id)
    .order("player_type", { ascending: true })
    .order("shirt_order", { ascending: true });

  return NextResponse.json({ registration: reg, players: players ?? [] });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  const { admin, errorResponse } = await requireAdminApi([
    "super_admin",
    "admin",
  ]);
  if (errorResponse) return errorResponse;

  const { id } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();
  const { data: existing, error: fetchErr } = await supabase
    .from("registrations")
    .select("id, category, registration_number, status")
    .eq("id", id)
    .maybeSingle();

  if (fetchErr || !existing) {
    return NextResponse.json({ error: "Registration not found." }, { status: 404 });
  }

  // Fast path: status-only toggle (Approve / Reject / Pending)
  const raw = body as Record<string, unknown>;
  if (raw && Object.keys(raw).length === 1 && "payment_status" in raw) {
    const parsedPayment = paymentStatusSchema.safeParse(raw.payment_status);
    if (!parsedPayment.success) {
      return NextResponse.json(
        { error: "Invalid payment status." },
        { status: 400 }
      );
    }

    const paidAt =
      parsedPayment.data === "paid" ? new Date().toISOString() : null;
    const { error: payErr } = await supabase
      .from("registrations")
      .update({ payment_status: parsedPayment.data, paid_at: paidAt })
      .eq("id", id);

    if (payErr) {
      if (
        payErr.code === "42703" ||
        payErr.code === "PGRST204" ||
        payErr.message?.includes("payment_status")
      ) {
        return NextResponse.json(
          {
            error:
              "Payment tracking is not enabled in the database yet. Run supabase/migrations/0004_payment_status.sql in Supabase SQL Editor first.",
          },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: "Could not update payment status." },
        { status: 500 }
      );
    }

    await writeAuditLog({
      adminUserId: admin.id,
      action: `registration.payment_${parsedPayment.data}`,
      entityType: "registration",
      entityId: id,
      metadata: {
        registration_number: existing.registration_number,
        payment_status: parsedPayment.data,
        paid_at: paidAt,
      },
    });

    return NextResponse.json({
      ok: true,
      payment_status: parsedPayment.data,
      paid_at: paidAt,
    });
  }

  if (raw && Object.keys(raw).length === 1 && "status" in raw) {
    const parsedStatus = registrationStatusSchema.safeParse(raw.status);
    if (!parsedStatus.success) {
      return NextResponse.json({ error: "Invalid status." }, { status: 400 });
    }

    const { error: updErr } = await supabase
      .from("registrations")
      .update({ status: parsedStatus.data })
      .eq("id", id);

    if (updErr) {
      if (updErr.code === "23505") {
        return NextResponse.json(
          {
            error:
              "Another active registration already exists for this school and category.",
          },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: "Could not update registration status." },
        { status: 500 }
      );
    }

    await writeAuditLog({
      adminUserId: admin.id,
      action: `registration.${parsedStatus.data}`,
      entityType: "registration",
      entityId: id,
      metadata: {
        registration_number: existing.registration_number,
        previous_status: existing.status,
        new_status: parsedStatus.data,
      },
    });

    return NextResponse.json({ ok: true, status: parsedStatus.data });
  }

  // Full registration + squad update
  const schema = createAdminRegistrationUpdateSchema(
    existing.category as TournamentCategory
  );
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || "Invalid registration details.",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error: rpcError } = await (supabase as any).rpc(
    "update_registration_full",
    {
      p_registration_id: id,
      p_teacher_name: parsed.data.escorting_teacher_name,
      p_teacher_phone: parsed.data.escorting_teacher_phone,
      p_status: parsed.data.status,
      p_players: parsed.data.players.map((p) => ({
        id: p.id || "",
        name: p.name,
        class: p.class,
        division: p.division,
        register_number: p.register_number,
        player_type: p.player_type,
      })),
      p_admin_user_id: admin.id,
    }
  );

  if (rpcError) {
    const msg = rpcError.message || "";
    if (msg.includes("PLAYER_REFERENCED_IN_MATCH_OR_AWARD")) {
      return NextResponse.json(
        {
          error:
            "Cannot remove a player who has recorded goals or tournament awards.",
        },
        { status: 409 }
      );
    }
    if (msg.includes("DUPLICATE_PLAYER_REGISTER_NUMBER")) {
      return NextResponse.json(
        { error: "Duplicate register numbers found within the squad." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Failed to save updated registration." },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  const { admin, errorResponse } = await requireAdminApi([
    "super_admin",
    "admin",
  ]);
  if (errorResponse) return errorResponse;

  const { id } = await params;
  const supabase = getSupabaseAdmin();

  const { data: existing } = await supabase
    .from("registrations")
    .select("id, registration_number, category, schools(name)")
    .eq("id", id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Registration not found." }, { status: 404 });
  }

  // Prevent deleting a team that already participates in tournament fixtures
  const { count: matchCount } = await supabase
    .from("matches")
    .select("id", { count: "exact", head: true })
    .or(`team_a_registration_id.eq.${id},team_b_registration_id.eq.${id}`);

  if ((matchCount ?? 0) > 0) {
    return NextResponse.json(
      {
        error:
          "This team is assigned to tournament fixtures and cannot be deleted. Reset the unstarted bracket first or reject the registration.",
      },
      { status: 409 }
    );
  }

  const { error: delErr } = await supabase
    .from("registrations")
    .delete()
    .eq("id", id);

  if (delErr) {
    return NextResponse.json(
      { error: "Could not delete registration." },
      { status: 500 }
    );
  }

  const schoolRel = existing.schools as { name?: string } | { name?: string }[] | null;
  const schoolName = Array.isArray(schoolRel)
    ? schoolRel[0]?.name
    : schoolRel?.name;

  await writeAuditLog({
    adminUserId: admin.id,
    action: "registration.deleted",
    entityType: "registration",
    entityId: id,
    metadata: {
      registration_number: existing.registration_number,
      category: existing.category,
      school_name: schoolName ?? null,
    },
  });

  return NextResponse.json({ ok: true });
}
