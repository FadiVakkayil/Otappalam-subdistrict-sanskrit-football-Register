import "server-only";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type { AdminRole, AdminUser } from "@/lib/types/database";

export async function getCurrentAdmin(): Promise<AdminUser | null> {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) return null;

    // Fetch role row via trusted admin client so RLS misconfigurations cannot silently block or escalate
    const adminClient = getSupabaseAdmin();
    const { data, error: roleError } = await adminClient
      .from("admin_users")
      .select("id, user_id, email, full_name, role, created_at")
      .eq("user_id", user.id)
      .maybeSingle();

    if (roleError || !data) return null;
    return data as AdminUser;
  } catch {
    return null;
  }
}

export async function requireAdminPage(
  allowedRoles?: AdminRole[]
): Promise<AdminUser> {
  const admin = await getCurrentAdmin();
  if (!admin) {
    redirect("/admin/login");
  }
  if (allowedRoles && !allowedRoles.includes(admin.role)) {
    redirect("/admin?unauthorized=1");
  }
  return admin;
}

export async function requireAdminApi(
  allowedRoles?: AdminRole[]
): Promise<{ admin: AdminUser; errorResponse: null } | { admin: null; errorResponse: NextResponse }> {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return {
      admin: null,
      errorResponse: NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      ),
    };
  }
  if (allowedRoles && !allowedRoles.includes(admin.role)) {
    return {
      admin: null,
      errorResponse: NextResponse.json(
        { error: "Insufficient permissions for this action." },
        { status: 403 }
      ),
    };
  }
  return { admin, errorResponse: null };
}

export async function writeAuditLog(params: {
  adminUserId: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
}) {
  try {
    const supabase = getSupabaseAdmin();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (supabase as any).from("audit_logs").insert({
      admin_user_id: params.adminUserId,
      action: params.action,
      entity_type: params.entityType,
      entity_id: params.entityId ?? null,
      metadata: params.metadata ?? {},
    });
  } catch {
    // Do not break primary operation if audit insert briefly fails
  }
}
