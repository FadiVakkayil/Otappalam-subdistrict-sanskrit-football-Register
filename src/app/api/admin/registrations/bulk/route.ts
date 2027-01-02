import { NextResponse } from "next/server";
import { z } from "zod";
import { verifySameOrigin } from "@/lib/security/csrf";
import { requireAdminApi, writeAuditLog } from "@/lib/security/auth-guard";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

const bulkStatusSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(200),
  status: z.enum(["pending", "approved", "rejected"]),
});

const bulkPaymentSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(200),
  payment_status: z.enum(["paid", "unpaid"]),
});

const bulkSchema = z.union([bulkStatusSchema, bulkPaymentSchema]);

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

  const parsed = bulkSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Select at least one valid registration." },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdmin();

  if ("payment_status" in parsed.data) {
    const { ids, payment_status } = parsed.data;
    const paidAt = payment_status === "paid" ? new Date().toISOString() : null;

    const { data: updated, error } = await supabase
      .from("registrations")
      .update({ payment_status, paid_at: paidAt })
      .in("id", ids)
      .select("id");

    if (error) {
      if (
        error.code === "42703" ||
        error.code === "PGRST204" ||
        error.message?.includes("payment_status")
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
        { error: "Bulk payment update failed." },
        { status: 500 }
      );
    }

    await writeAuditLog({
      adminUserId: admin.id,
      action: `registrations.bulk_payment_${payment_status}`,
      entityType: "registration",
      metadata: {
        count: updated?.length ?? 0,
        payment_status,
        paid_at: paidAt,
        ids: ids.slice(0, 20),
      },
    });

    return NextResponse.json({
      ok: true,
      count: updated?.length ?? 0,
      payment_status,
      paid_at: paidAt,
    });
  }

  const { ids, status } = parsed.data;
  const { data: updated, error } = await supabase
    .from("registrations")
    .update({ status })
    .in("id", ids)
    .select("id, status");

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        {
          error:
            "One or more selected schools already have another active registration in the same category.",
        },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Bulk status update failed." },
      { status: 500 }
    );
  }

  await writeAuditLog({
    adminUserId: admin.id,
    action: `registrations.bulk_${status}`,
    entityType: "registration",
    metadata: { count: updated?.length ?? 0, status, ids: ids.slice(0, 20) },
  });

  return NextResponse.json({
    ok: true,
    count: updated?.length ?? 0,
    status,
  });
}
