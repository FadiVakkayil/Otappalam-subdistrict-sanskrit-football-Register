import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/security/csrf";
import { getCurrentAdmin, writeAuditLog } from "@/lib/security/auth-guard";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  const admin = await getCurrentAdmin();
  try {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  } catch {
    // Ignore cookie cleanup failure
  }

  if (admin) {
    await writeAuditLog({
      adminUserId: admin.id,
      action: "admin.logout",
      entityType: "admin_user",
      entityId: admin.id,
    });
  }

  return NextResponse.json({ ok: true });
}
