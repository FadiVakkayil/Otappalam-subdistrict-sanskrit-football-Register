import { NextResponse } from "next/server";
import { requireAdminApi, writeAuditLog } from "@/lib/security/auth-guard";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { buildCsv, formatDateTime } from "@/lib/utils";
import type { Player } from "@/lib/types/database";

export async function GET(request: Request) {
  const { admin, errorResponse } = await requireAdminApi([
    "super_admin",
    "admin",
  ]);
  if (errorResponse) return errorResponse;

  const url = new URL(request.url);
  const category = url.searchParams.get("category");
  const status = url.searchParams.get("status");

  const supabase = getSupabaseAdmin();
  let query = supabase
    .from("registrations")
    .select("*, schools(name), players(name, class, division, register_number, player_type, shirt_order)")
    .order("category", { ascending: true })
    .order("submitted_at", { ascending: false });

  if (category === "UP" || category === "HS") {
    query = query.eq("category", category);
  }
  if (status === "pending" || status === "approved" || status === "rejected") {
    query = query.eq("status", status);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json(
      { error: "Failed to export registrations." },
      { status: 500 }
    );
  }

  const headers = [
    "Registration ID",
    "Category",
    "School Name",
    "Status",
    "Payment Status",
    "Paid At",
    "Escorting Teacher",
    "Teacher Phone",
    "Submitted At",
    "Player Role",
    "Player #",
    "Player Name",
    "Class",
    "Division",
    "Register Number",
  ];

  const rows: unknown[][] = [];
  for (const reg of data ?? []) {
    const schoolRel = reg.schools as { name?: string } | { name?: string }[] | null;
    const schoolName = Array.isArray(schoolRel)
      ? schoolRel[0]?.name ?? ""
      : schoolRel?.name ?? "";

    const players = ((reg.players ?? []) as Player[]).sort((a, b) => {
      if (a.player_type !== b.player_type) {
        return a.player_type === "starting" ? -1 : 1;
      }
      return a.shirt_order - b.shirt_order;
    });

    const payLabel = reg.payment_status === "paid" ? "Paid" : "Not Paid";
    const paidAtLabel = reg.paid_at ? formatDateTime(reg.paid_at) : "";

    if (players.length === 0) {
      rows.push([
        reg.registration_number,
        reg.category,
        schoolName,
        reg.status,
        payLabel,
        paidAtLabel,
        reg.escorting_teacher_name,
        reg.escorting_teacher_phone,
        formatDateTime(reg.submitted_at),
        "",
        "",
        "",
        "",
        "",
        "",
      ]);
    } else {
      let starterIdx = 0;
      let subIdx = 0;
      for (const p of players) {
        const label =
          p.player_type === "starting"
            ? `${++starterIdx}`
            : `S${++subIdx}`;
        rows.push([
          reg.registration_number,
          reg.category,
          schoolName,
          reg.status,
          payLabel,
          paidAtLabel,
          reg.escorting_teacher_name,
          reg.escorting_teacher_phone,
          formatDateTime(reg.submitted_at),
          p.player_type,
          label,
          p.name,
          p.class,
          p.division,
          p.register_number,
        ]);
      }
    }
  }

  const csv = buildCsv(headers, rows);

  await writeAuditLog({
    adminUserId: admin.id,
    action: "registrations.exported_csv",
    entityType: "registration",
    metadata: {
      category: category || "ALL",
      status: status || "ALL",
      row_count: rows.length,
    },
  });

  const filename = `sanskrit-football-registrations-${(category || "all").toLowerCase()}.csv`;

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
