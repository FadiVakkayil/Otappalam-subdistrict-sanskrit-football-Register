import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/security/csrf";
import { requireAdminApi, writeAuditLog } from "@/lib/security/auth-guard";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { adminAccountRoleUpdateSchema } from "@/lib/validation/admin";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  const { admin, errorResponse } = await requireAdminApi(["super_admin"]);
  if (errorResponse) return errorResponse;

  const { id } = await params;
  if (id === admin.id) {
    return NextResponse.json(
      { error: "You cannot modify your own administrator role." },
      { status: 400 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = adminAccountRoleUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid role data." }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("admin_users")
    .update(parsed.data)
    .eq("id", id)
    .select("id, user_id, email, full_name, role, created_at")
    .single();

  if (error) {
    return NextResponse.json(
      { error: "Could not update administrator account." },
      { status: 500 }
    );
  }

  await writeAuditLog({
    adminUserId: admin.id,
    action: "admin_account.updated",
    entityType: "admin_user",
    entityId: id,
    metadata: parsed.data as Record<string, unknown>,
  });

  return NextResponse.json({ ok: true, account: data });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  const { admin, errorResponse } = await requireAdminApi(["super_admin"]);
  if (errorResponse) return errorResponse;

  const { id } = await params;
  if (id === admin.id) {
    return NextResponse.json(
      { error: "You cannot remove your own active administrator account." },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdmin();
  const { data: target } = await supabase
    .from("admin_users")
    .select("id, user_id, email")
    .eq("id", id)
    .maybeSingle();

  if (!target) {
    return NextResponse.json({ error: "Account not found." }, { status: 404 });
  }

  const { error } = await supabase.from("admin_users").delete().eq("id", id);
  if (error) {
    return NextResponse.json(
      { error: "Failed to revoke administrator access." },
      { status: 500 }
    );
  }

  // Also disable/remove auth user if possible
  await supabase.auth.admin.deleteUser(target.user_id).catch(() => {});

  await writeAuditLog({
    adminUserId: admin.id,
    action: "admin_account.deleted",
    entityType: "admin_user",
    entityId: id,
    metadata: { email: target.email },
  });

  return NextResponse.json({ ok: true });
}
