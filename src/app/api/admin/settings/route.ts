import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/security/csrf";
import { requireAdminApi, writeAuditLog } from "@/lib/security/auth-guard";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { tournamentSettingsUpdateSchema } from "@/lib/validation/admin";

export async function PATCH(request: Request) {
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

  const parsed = tournamentSettingsUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid settings." },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("tournament_settings")
    .update(parsed.data)
    .eq("id", 1)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json(
      { error: "Failed to update tournament settings." },
      { status: 500 }
    );
  }

  const onlyRegOpenToggled =
    Object.keys(parsed.data).length === 1 && "registration_open" in parsed.data;
  const action = onlyRegOpenToggled
    ? parsed.data.registration_open
      ? "settings.registration_opened"
      : "settings.registration_closed"
    : "settings.updated";

  await writeAuditLog({
    adminUserId: admin.id,
    action,
    entityType: "tournament_settings",
    entityId: "1",
    metadata: parsed.data as Record<string, unknown>,
  });

  return NextResponse.json({ ok: true, settings: data });
}
