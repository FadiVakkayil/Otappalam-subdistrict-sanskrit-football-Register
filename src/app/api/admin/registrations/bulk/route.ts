import { NextResponse } from "next/server";
import { z } from "zod";
import { verifySameOrigin } from "@/lib/security/csrf";
import { requireAdminApi, writeAuditLog } from "@/lib/security/auth-guard";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

const bulkSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(200),
  status: z.enum(["pending", "approved", "rejected"]),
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

  const parsed = bulkSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Select at least one valid registration." },
      { status: 400 }
    );
  }

  const { ids, status } = parsed.data;
  const supabase = getSupabaseAdmin();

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
