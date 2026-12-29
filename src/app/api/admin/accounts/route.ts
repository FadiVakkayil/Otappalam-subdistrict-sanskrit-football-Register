import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/security/csrf";
import { requireAdminApi, writeAuditLog } from "@/lib/security/auth-guard";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { adminAccountCreateSchema } from "@/lib/validation/admin";

export async function POST(request: Request) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  const { admin, errorResponse } = await requireAdminApi(["super_admin"]);
  if (errorResponse) return errorResponse;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = adminAccountCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid account details." },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdmin();
  const normalizedEmail = parsed.data.email.toLowerCase();

  const { data: createdAuth, error: authErr } =
    await supabase.auth.admin.createUser({
      email: normalizedEmail,
      password: parsed.data.password,
      email_confirm: true,
    });

  if (authErr || !createdAuth.user) {
    return NextResponse.json(
      { error: "Could not create auth account (email may already exist)." },
      { status: 409 }
    );
  }

  const { data: createdAdmin, error: dbErr } = await supabase
    .from("admin_users")
    .insert({
      user_id: createdAuth.user.id,
      email: normalizedEmail,
      full_name: parsed.data.full_name,
      role: parsed.data.role,
    })
    .select("id, user_id, email, full_name, role, created_at")
    .single();

  if (dbErr) {
    // Roll back auth user creation if admin_users insert failed
    await supabase.auth.admin.deleteUser(createdAuth.user.id);
    return NextResponse.json(
      { error: "Failed to save administrator role." },
      { status: 500 }
    );
  }

  await writeAuditLog({
    adminUserId: admin.id,
    action: "admin_account.created",
    entityType: "admin_user",
    entityId: createdAdmin.id,
    metadata: { email: normalizedEmail, role: parsed.data.role },
  });

  return NextResponse.json({ ok: true, account: createdAdmin });
}
