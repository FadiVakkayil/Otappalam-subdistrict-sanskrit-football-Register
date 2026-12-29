import { NextResponse } from "next/server";
import { verifySameOrigin } from "@/lib/security/csrf";
import { requireAdminApi, writeAuditLog } from "@/lib/security/auth-guard";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { schoolCreateSchema } from "@/lib/validation/admin";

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

  const parsed = schoolCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid school data." },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("schools")
    .insert({
      name: parsed.data.name,
      category: parsed.data.category,
      is_active: parsed.data.is_active,
    })
    .select("*")
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        { error: "That school already exists in the selected category." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Failed to add school." },
      { status: 500 }
    );
  }

  await writeAuditLog({
    adminUserId: admin.id,
    action: "school.created",
    entityType: "school",
    entityId: data.id,
    metadata: { name: data.name, category: data.category },
  });

  return NextResponse.json({ ok: true, school: data });
}
