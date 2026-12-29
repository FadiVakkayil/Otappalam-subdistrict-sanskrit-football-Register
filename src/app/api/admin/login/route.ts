import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/security/csrf";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { writeAuditLog } from "@/lib/security/auth-guard";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { adminLoginSchema } from "@/lib/validation/admin";

export async function POST(request: Request) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  const limit = await enforceRateLimit(request, "admin_login", 8, 900);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Too many login attempts. Please wait ${limit.retryAfterSeconds} seconds.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = adminLoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Enter valid credentials." },
      { status: 400 }
    );
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: parsed.data.email.toLowerCase(),
      password: parsed.data.password,
    });

    if (error || !data.user) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const adminClient = getSupabaseAdmin();
    const { data: adminRow, error: roleError } = await adminClient
      .from("admin_users")
      .select("id, role, full_name, email")
      .eq("user_id", data.user.id)
      .maybeSingle();

    if (roleError || !adminRow) {
      // Sign out non-admin auth accounts immediately
      await supabase.auth.signOut();
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    await writeAuditLog({
      adminUserId: adminRow.id,
      action: "admin.login",
      entityType: "admin_user",
      entityId: adminRow.id,
      metadata: { role: adminRow.role },
    });

    return NextResponse.json({
      ok: true,
      admin: {
        id: adminRow.id,
        email: adminRow.email,
        full_name: adminRow.full_name,
        role: adminRow.role,
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Authentication service unavailable. Check Supabase configuration." },
      { status: 500 }
    );
  }
}
