import { requireAdminPage } from "@/lib/security/auth-guard";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminAuditLogsPage() {
  await requireAdminPage(["super_admin", "admin"]);
  const supabase = getSupabaseAdmin();

  const [{ data: logs }, { data: admins }] = await Promise.all([
    supabase
      .from("audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(150),
    supabase.from("admin_users").select("id, email, full_name"),
  ]);

  const adminMap = new Map<string, string>();
  for (const a of admins ?? []) {
    adminMap.set(a.id, a.full_name || a.email);
  }

  const rows = logs ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">
          Administrative Audit Logs
        </h1>
        <p className="text-sm text-ink-secondary">
          Append-only record of recent administrative, scoring, bracket, and settings actions.
        </p>
      </div>

      {/* Desktop Table */}
      <Card className="hidden md:block overflow-hidden">
        {rows.length === 0 ? (
          <div className="p-10 text-center text-sm text-ink-secondary">
            No administrative activity logged yet.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Timestamp</TableHead>
                <TableHead>Administrator</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Entity</TableHead>
                <TableHead>Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((log) => (
                <TableRow key={log.id}>
                  <TableCell className="whitespace-nowrap font-mono text-xs text-ink-secondary">
                    {formatDateTime(log.created_at)}
                  </TableCell>
                  <TableCell className="text-sm font-medium">
                    {log.admin_user_id
                      ? adminMap.get(log.admin_user_id) ?? "Admin"
                      : "System"}
                  </TableCell>
                  <TableCell>
                    <Badge variant="default" className="font-mono text-[11px]">
                      {log.action}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-ink-secondary capitalize">
                    {log.entity_type}
                  </TableCell>
                  <TableCell className="font-mono text-[11px] text-ink-secondary max-w-xs truncate">
                    {JSON.stringify(log.metadata ?? {})}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* Mobile Cards */}
      <div className="space-y-3 md:hidden">
        {rows.length === 0 ? (
          <Card className="p-8 text-center text-sm text-ink-secondary">
            No administrative activity logged yet.
          </Card>
        ) : (
          rows.map((log) => (
            <Card key={log.id} className="p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Badge variant="default" className="font-mono text-[11px]">
                  {log.action}
                </Badge>
                <span className="font-mono text-[11px] text-ink-secondary">
                  {formatDateTime(log.created_at)}
                </span>
              </div>
              <p className="text-xs text-ink">
                By:{" "}
                <strong>
                  {log.admin_user_id
                    ? adminMap.get(log.admin_user_id) ?? "Admin"
                    : "System"}
                </strong>{" "}
                · {log.entity_type}
              </p>
              <p className="font-mono text-[11px] text-ink-secondary break-all">
                {JSON.stringify(log.metadata ?? {})}
              </p>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
