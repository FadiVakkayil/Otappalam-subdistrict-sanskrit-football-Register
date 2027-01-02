"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCheck,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  IndianRupee,
  Loader2,
  Phone,
  RotateCcw,
  Search,
  Trash2,
  UserCheck,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Sheet,
  SheetContent,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  CategoryBadge,
  PaymentStatusBadge,
  RegistrationStatusBadge,
} from "@/components/brand/category-badge";
import { formatDateOnly, formatDateTime, formatPhoneDisplay } from "@/lib/utils";
import type {
  AdminRole,
  PaymentStatus,
  Player,
  RegistrationStatus,
  TournamentCategory,
} from "@/lib/types/database";

export interface RegistrationRowItem {
  id: string;
  registration_number: string;
  category: TournamentCategory;
  school_name: string;
  escorting_teacher_name: string;
  escorting_teacher_phone: string;
  status: RegistrationStatus;
  payment_status: PaymentStatus;
  paid_at: string | null;
  submitted_at: string;
  starting_count: number;
  substitute_count: number;
}

export interface MissingSchoolItem {
  id: string;
  name: string;
  category: TournamentCategory;
}

export function RegistrationsTable({
  initialRows,
  missingSchools,
  adminRole,
  paymentTrackingReady = true,
}: {
  initialRows: RegistrationRowItem[];
  missingSchools: MissingSchoolItem[];
  adminRole: AdminRole;
  paymentTrackingReady?: boolean;
}) {
  const router = useRouter();
  const canMutate = adminRole === "super_admin" || adminRole === "admin";

  const [rows, setRows] = useState<RegistrationRowItem[]>(initialRows);
  const [tab, setTab] = useState<"ALL" | TournamentCategory | "MISSING">("ALL");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | RegistrationStatus>("ALL");
  const [paymentFilter, setPaymentFilter] = useState<"ALL" | PaymentStatus>("ALL");
  const [sortBy, setSortBy] = useState<"newest" | "oldest" | "school" | "players">(
    "school"
  );
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [payBusyId, setPayBusyId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<RegistrationRowItem | null>(
    null
  );

  // Quick Squad Preview Slide-over Drawer
  const [previewRow, setPreviewRow] = useState<RegistrationRowItem | null>(null);
  const [previewPlayers, setPreviewPlayers] = useState<Player[]>([]);
  const [previewLoading, setPreviewLoading] = useState(false);

  const filtered = useMemo(() => {
    if (tab === "MISSING") return [];
    const q = search.trim().toLowerCase();
    const list = rows.filter((r) => {
      if (tab !== "ALL" && r.category !== tab) return false;
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
      if (paymentFilter !== "ALL" && r.payment_status !== paymentFilter) return false;
      if (q) {
        const hay = `${r.school_name} ${r.registration_number} ${r.escorting_teacher_name} ${r.escorting_teacher_phone}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "oldest") {
        return new Date(a.submitted_at).getTime() - new Date(b.submitted_at).getTime();
      }
      if (sortBy === "newest") {
        return new Date(b.submitted_at).getTime() - new Date(a.submitted_at).getTime();
      }
      if (sortBy === "players") {
        return (
          b.starting_count +
          b.substitute_count -
          (a.starting_count + a.substitute_count)
        );
      }
      return a.school_name.localeCompare(b.school_name);
    });
  }, [rows, tab, statusFilter, paymentFilter, search, sortBy]);

  const filteredPendingIds = useMemo(
    () => filtered.filter((r) => r.status === "pending").map((r) => r.id),
    [filtered]
  );

  const allFilteredSelected =
    filtered.length > 0 && filtered.every((r) => selectedIds.includes(r.id));

  function toggleSelectAll(checked: boolean) {
    if (checked) {
      setSelectedIds(filtered.map((r) => r.id));
    } else {
      setSelectedIds([]);
    }
  }

  function toggleSelectOne(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function openQuickPreview(row: RegistrationRowItem) {
    setPreviewRow(row);
    setPreviewPlayers([]);
    setPreviewLoading(true);
    try {
      const res = await fetch(`/api/admin/registrations/${row.id}`);
      if (res.ok) {
        const json = await res.json();
        setPreviewPlayers((json.players ?? []) as Player[]);
      } else {
        toast.error("Could not load squad roster.");
      }
    } catch {
      toast.error("Network error loading squad.");
    } finally {
      setPreviewLoading(false);
    }
  }

  async function updateStatus(id: string, status: RegistrationStatus) {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/registrations/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Could not update status.");
        return;
      }
      setRows((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
      if (previewRow?.id === id) {
        setPreviewRow((prev) => (prev ? { ...prev, status } : null));
      }
      toast.success(`Marked as ${status}.`);
      router.refresh();
    } catch {
      toast.error("Network error.");
    } finally {
      setBusyId(null);
    }
  }

  async function updatePaymentStatus(id: string, payment_status: PaymentStatus) {
    setPayBusyId(id);
    try {
      const res = await fetch(`/api/admin/registrations/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payment_status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Could not update payment status.");
        return;
      }
      const paidAt = data.paid_at ?? null;
      setRows((prev) =>
        prev.map((r) =>
          r.id === id ? { ...r, payment_status, paid_at: paidAt } : r
        )
      );
      if (previewRow?.id === id) {
        setPreviewRow((prev) =>
          prev ? { ...prev, payment_status, paid_at: paidAt } : null
        );
      }
      toast.success(
        payment_status === "paid" ? "Marked as Paid." : "Marked as Not Paid."
      );
      router.refresh();
    } catch {
      toast.error("Network error.");
    } finally {
      setPayBusyId(null);
    }
  }

  async function runBulkPayment(ids: string[], payment_status: PaymentStatus) {
    if (ids.length === 0) return;
    setBulkBusy(true);
    try {
      const res = await fetch("/api/admin/registrations/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, payment_status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Bulk payment update failed.");
        return;
      }
      const idSet = new Set(ids);
      const paidAt = data.paid_at ?? null;
      setRows((prev) =>
        prev.map((r) =>
          idSet.has(r.id) ? { ...r, payment_status, paid_at: paidAt } : r
        )
      );
      setSelectedIds([]);
      toast.success(
        `${data.count} team(s) marked as ${payment_status === "paid" ? "Paid" : "Not Paid"}.`
      );
      router.refresh();
    } catch {
      toast.error("Network error.");
    } finally {
      setBulkBusy(false);
    }
  }

  async function runBulkStatus(ids: string[], status: RegistrationStatus) {
    if (ids.length === 0) return;
    setBulkBusy(true);
    try {
      const res = await fetch("/api/admin/registrations/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Bulk action failed.");
        return;
      }
      const idSet = new Set(ids);
      setRows((prev) =>
        prev.map((r) => (idSet.has(r.id) ? { ...r, status } : r))
      );
      setSelectedIds([]);
      toast.success(`${data.count} registration(s) marked as ${status}.`);
      router.refresh();
    } catch {
      toast.error("Network error.");
    } finally {
      setBulkBusy(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setBusyId(target.id);
    try {
      const res = await fetch(`/api/admin/registrations/${target.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Could not delete registration.");
        return;
      }
      setRows((prev) => prev.filter((r) => r.id !== target.id));
      setSelectedIds((prev) => prev.filter((id) => id !== target.id));
      if (previewRow?.id === target.id) setPreviewRow(null);
      toast.success(`Deleted ${target.school_name}.`);
      setDeleteTarget(null);
      router.refresh();
    } catch {
      toast.error("Network error.");
    } finally {
      setBusyId(null);
    }
  }

  const exportHref = `/api/admin/registrations/export?${new URLSearchParams({
    ...(tab === "UP" || tab === "HS" ? { category: tab } : {}),
    ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
  }).toString()}`;

  const upCount = rows.filter((r) => r.category === "UP").length;
  const hsCount = rows.filter((r) => r.category === "HS").length;
  const paidCount = rows.filter((r) => r.payment_status === "paid").length;
  const unpaidCount = rows.length - paidCount;
  const hasActiveFilters =
    search.trim() !== "" || statusFilter !== "ALL" || paymentFilter !== "ALL";

  const previewStarters = previewPlayers.filter((p) => p.player_type === "starting");
  const previewSubs = previewPlayers.filter((p) => p.player_type === "substitute");

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">
            School Registrations
          </h1>
          <p className="text-sm text-ink-secondary">
            Click any school to preview its full squad inline, or select multiple teams for bulk approval.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canMutate && filteredPendingIds.length > 0 && tab !== "MISSING" && (
            <Button
              size="sm"
              variant="success"
              disabled={bulkBusy}
              onClick={() => runBulkStatus(filteredPendingIds, "approved")}
            >
              {bulkBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCheck className="h-4 w-4" aria-hidden="true" />
              )}
              Approve All Pending ({filteredPendingIds.length})
            </Button>
          )}
          {canMutate && (
            <Button asChild variant="outline" size="sm">
              <a href={exportHref} download>
                <Download className="h-4 w-4" aria-hidden="true" />
                Export CSV
              </a>
            </Button>
          )}
        </div>
      </div>

      {/* Category & Missing Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={tab}
          onValueChange={(v) => {
            setTab(v as typeof tab);
            setSelectedIds([]);
          }}
        >
          <TabsList>
            <TabsTrigger value="ALL">All ({rows.length})</TabsTrigger>
            <TabsTrigger value="UP">UP ({upCount})</TabsTrigger>
            <TabsTrigger value="HS">HS ({hsCount})</TabsTrigger>
            <TabsTrigger value="MISSING">
              Not Registered ({missingSchools.length})
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {tab !== "MISSING" && (
          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-ink-secondary">
            <span>
              <strong className="text-success tabular-nums">{paidCount}</strong> Paid ·{" "}
              <strong className="text-error tabular-nums">{unpaidCount}</strong> Not Paid
            </span>
            <span className="text-line-strong">|</span>
            <span>
              Showing <strong className="text-ink tabular-nums">{filtered.length}</strong> of{" "}
              <strong className="text-ink tabular-nums">{rows.length}</strong> teams
            </span>
          </div>
        )}
      </div>

      {!paymentTrackingReady && (
        <div
          role="note"
          className="flex items-start gap-2.5 rounded-2xl border border-warning/35 bg-warning-tint/70 px-4 py-3 text-xs font-medium text-[#7c4303]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            To enable saving Paid / Not Paid status, run{" "}
            <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-[11px] font-bold">
              supabase/migrations/0004_payment_status.sql
            </code>{" "}
            in your Supabase SQL Editor.
          </span>
        </div>
      )}

      {tab === "MISSING" ? (
        <Card className="p-6">
          {missingSchools.length === 0 ? (
            <div className="py-8 text-center">
              <CheckCircle2 className="mx-auto mb-2.5 h-10 w-10 text-success" />
              <p className="font-display text-base font-bold text-ink">
                100% of active schools have registered!
              </p>
              <p className="mt-1 text-sm text-ink-secondary">
                Every active Upper Primary and High School team is in the system.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm font-semibold text-ink">
                Schools that have not submitted a registration yet:
              </p>
              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {missingSchools.map((s) => (
                  <li
                    key={`${s.category}-${s.id}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-subtle/60 px-3.5 py-2.5"
                  >
                    <span className="truncate text-sm font-semibold text-ink">
                      {s.name}
                    </span>
                    <CategoryBadge category={s.category} />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      ) : (
        <>
          {/* Search & Filters */}
          <div className="flex flex-col gap-2.5 rounded-2xl border border-line bg-surface p-3 shadow-sm sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search school name, reg ID, teacher, or phone..."
                className="pl-9 h-10 border-line"
                aria-label="Search registrations"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
              <Select
                value={statusFilter}
                onValueChange={(v) => setStatusFilter(v as "ALL" | RegistrationStatus)}
              >
                <SelectTrigger className="w-[140px] h-10" aria-label="Filter by status">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Statuses</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                </SelectContent>
              </Select>

              <Select
                value={paymentFilter}
                onValueChange={(v) => setPaymentFilter(v as "ALL" | PaymentStatus)}
              >
                <SelectTrigger className="w-[145px] h-10" aria-label="Filter by payment">
                  <SelectValue placeholder="Payment" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Payments</SelectItem>
                  <SelectItem value="paid">Paid</SelectItem>
                  <SelectItem value="unpaid">Not Paid</SelectItem>
                </SelectContent>
              </Select>

              <Select value={sortBy} onValueChange={(v) => setSortBy(v as typeof sortBy)}>
                <SelectTrigger className="w-[155px] h-10" aria-label="Sort registrations">
                  <SelectValue placeholder="Sort by" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="school">School Name (A–Z)</SelectItem>
                  <SelectItem value="newest">Newest First</SelectItem>
                  <SelectItem value="oldest">Oldest First</SelectItem>
                  <SelectItem value="players">Squad Size</SelectItem>
                </SelectContent>
              </Select>

              {hasActiveFilters && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-10 text-xs"
                  onClick={() => {
                    setSearch("");
                    setStatusFilter("ALL");
                    setPaymentFilter("ALL");
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reset
                </Button>
              )}
            </div>
          </div>

          {/* Bulk Selection Toolbar */}
          {canMutate && selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-primary/35 bg-brand-tint px-4 py-3 shadow-sm">
              <div className="flex items-center gap-2.5">
                <Badge variant="solid" className="font-mono">
                  {selectedIds.length} selected
                </Badge>
                <button
                  type="button"
                  className="text-xs font-semibold text-ink-secondary hover:text-ink cursor-pointer"
                  onClick={() => setSelectedIds([])}
                >
                  Clear selection
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="text-success border-success/35 hover:bg-success-tint"
                  disabled={bulkBusy || !paymentTrackingReady}
                  onClick={() => runBulkPayment(selectedIds, "paid")}
                >
                  <IndianRupee className="h-3.5 w-3.5" aria-hidden="true" />
                  Mark Paid
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="text-error border-error/30 hover:bg-error-tint"
                  disabled={bulkBusy || !paymentTrackingReady}
                  onClick={() => runBulkPayment(selectedIds, "unpaid")}
                >
                  Mark Unpaid
                </Button>
                <Button
                  size="sm"
                  variant="success"
                  disabled={bulkBusy}
                  onClick={() => runBulkStatus(selectedIds, "approved")}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Approve Selected
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="text-warning border-warning/35 hover:bg-warning-tint"
                  disabled={bulkBusy}
                  onClick={() => runBulkStatus(selectedIds, "rejected")}
                >
                  <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  Reject Selected
                </Button>
              </div>
            </div>
          )}

          {/* Desktop Clean Data Table */}
          <Card className="hidden md:block overflow-hidden">
            {filtered.length === 0 ? (
              <div className="p-12 text-center">
                <p className="font-display text-base font-bold text-ink">
                  No matching registrations found
                </p>
                <p className="mt-1 text-sm text-ink-secondary">
                  Try clearing your search or switching tabs.
                </p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    {canMutate && (
                      <TableHead className="w-11 pr-0">
                        <Checkbox
                          checked={allFilteredSelected}
                          onCheckedChange={(c) => toggleSelectAll(c === true)}
                          aria-label="Select all visible registrations"
                        />
                      </TableHead>
                    )}
                    <TableHead>School</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Teacher</TableHead>
                    <TableHead>Squad</TableHead>
                    <TableHead>Payment</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((row) => {
                    const isSelected = selectedIds.includes(row.id);
                    return (
                      <TableRow
                        key={row.id}
                        className={isSelected ? "bg-brand-tint/45" : undefined}
                      >
                        {canMutate && (
                          <TableCell className="pr-0">
                            <Checkbox
                              checked={isSelected}
                              onCheckedChange={() => toggleSelectOne(row.id)}
                              aria-label={`Select ${row.school_name}`}
                            />
                          </TableCell>
                        )}
                        <TableCell>
                          <button
                            type="button"
                            onClick={() => openQuickPreview(row)}
                            className="text-left group cursor-pointer"
                          >
                            <p className="font-bold text-ink group-hover:text-brand-primary transition-colors">
                              {row.school_name}
                            </p>
                            <p className="mt-0.5 font-mono text-[11px] text-ink-secondary">
                              {row.registration_number} · {formatDateOnly(row.submitted_at)}
                            </p>
                          </button>
                        </TableCell>
                        <TableCell>
                          <CategoryBadge category={row.category} />
                        </TableCell>
                        <TableCell>
                          <p className="text-sm font-medium text-ink">
                            {row.escorting_teacher_name}
                          </p>
                          <p className="font-mono text-xs text-ink-secondary">
                            {formatPhoneDisplay(row.escorting_teacher_phone)}
                          </p>
                        </TableCell>
                        <TableCell>
                          <span className="font-mono text-sm font-extrabold text-ink tabular-nums">
                            {row.starting_count + row.substitute_count}
                          </span>
                          <span className="ml-1 text-xs text-ink-secondary">
                            ({row.starting_count}+{row.substitute_count})
                          </span>
                        </TableCell>
                        <TableCell>
                          {canMutate ? (
                            <button
                              type="button"
                              disabled={payBusyId === row.id || bulkBusy || !paymentTrackingReady}
                              onClick={() =>
                                updatePaymentStatus(
                                  row.id,
                                  row.payment_status === "paid" ? "unpaid" : "paid"
                                )
                              }
                              title={
                                row.payment_status === "paid"
                                  ? "Click to mark as Not Paid"
                                  : "Click to mark as Paid"
                              }
                              className="inline-flex items-center gap-1 rounded-full transition-transform hover:scale-105 active:scale-95 disabled:opacity-50 cursor-pointer"
                            >
                              {payBusyId === row.id ? (
                                <Badge variant="neutral">
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                  Saving
                                </Badge>
                              ) : (
                                <PaymentStatusBadge status={row.payment_status} />
                              )}
                            </button>
                          ) : (
                            <PaymentStatusBadge status={row.payment_status} />
                          )}
                        </TableCell>
                        <TableCell>
                          <RegistrationStatusBadge status={row.status} />
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 px-2.5 text-xs"
                              onClick={() => openQuickPreview(row)}
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              Squad
                            </Button>
                            {canMutate && row.status !== "approved" && (
                              <Button
                                size="sm"
                                variant="success"
                                className="h-8 px-2.5 text-xs"
                                disabled={busyId === row.id || bulkBusy}
                                onClick={() => updateStatus(row.id, "approved")}
                              >
                                {busyId === row.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  "Approve"
                                )}
                              </Button>
                            )}
                            {canMutate && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-error hover:bg-error-tint"
                                disabled={busyId === row.id}
                                onClick={() => setDeleteTarget(row)}
                                aria-label={`Delete ${row.school_name}`}
                                title="Delete registration"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </Card>

          {/* Mobile Cards Layout */}
          <div className="space-y-3 md:hidden">
            {filtered.length === 0 ? (
              <Card className="p-8 text-center text-sm text-ink-secondary">
                No matching registrations found.
              </Card>
            ) : (
              filtered.map((row) => (
                <Card key={row.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      {canMutate && (
                        <Checkbox
                          className="mt-0.5"
                          checked={selectedIds.includes(row.id)}
                          onCheckedChange={() => toggleSelectOne(row.id)}
                          aria-label={`Select ${row.school_name}`}
                        />
                      )}
                      <div className="min-w-0">
                        <p className="font-display font-bold text-ink text-sm leading-snug">
                          {row.school_name}
                        </p>
                        <p className="font-mono text-xs text-ink-secondary mt-0.5">
                          {row.registration_number}
                        </p>
                      </div>
                    </div>
                    <RegistrationStatusBadge status={row.status} />
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
                    <CategoryBadge category={row.category} />
                    <PaymentStatusBadge status={row.payment_status} />
                    <span className="font-mono font-semibold text-ink">
                      {row.starting_count + row.substitute_count} players
                    </span>
                    <span>· {formatDateOnly(row.submitted_at)}</span>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1 h-9"
                      onClick={() => openQuickPreview(row)}
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      Preview Squad
                    </Button>
                    {canMutate && (
                      <Button
                        size="sm"
                        variant={row.payment_status === "paid" ? "outline" : "secondary"}
                        className="h-9"
                        disabled={payBusyId === row.id || !paymentTrackingReady}
                        onClick={() =>
                          updatePaymentStatus(
                            row.id,
                            row.payment_status === "paid" ? "unpaid" : "paid"
                          )
                        }
                      >
                        {payBusyId === row.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <IndianRupee className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        {row.payment_status === "paid" ? "Unpaid" : "Mark Paid"}
                      </Button>
                    )}
                    {canMutate && row.status !== "approved" && (
                      <Button
                        size="sm"
                        variant="success"
                        className="h-9"
                        disabled={busyId === row.id}
                        onClick={() => updateStatus(row.id, "approved")}
                      >
                        Approve
                      </Button>
                    )}
                  </div>
                </Card>
              ))
            )}
          </div>
        </>
      )}

      {/* Quick Squad Preview Slide-Over Drawer */}
      <Sheet
        open={Boolean(previewRow)}
        onOpenChange={(open) => !open && setPreviewRow(null)}
      >
        <SheetContent side="right" className="w-full max-w-md sm:max-w-lg p-0 flex flex-col">
          {previewRow && (
            <>
              <div className="border-b border-line bg-surface-subtle/70 p-5 pr-12">
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <CategoryBadge category={previewRow.category} />
                  <RegistrationStatusBadge status={previewRow.status} />
                  <PaymentStatusBadge status={previewRow.payment_status} />
                </div>
                <SheetTitle className="text-lg font-extrabold text-ink leading-snug">
                  {previewRow.school_name}
                </SheetTitle>
                <p className="mt-1 font-mono text-xs text-ink-secondary">
                  {previewRow.registration_number} · {formatDateTime(previewRow.submitted_at)}
                </p>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-line bg-surface p-3">
                    <p className="flex items-center gap-1 text-[11px] font-semibold text-ink-secondary">
                      <UserCheck className="h-3.5 w-3.5 text-brand-primary" />
                      Teacher
                    </p>
                    <p className="mt-1 text-sm font-bold text-ink truncate">
                      {previewRow.escorting_teacher_name}
                    </p>
                  </div>
                  <div className="rounded-xl border border-line bg-surface p-3">
                    <p className="flex items-center gap-1 text-[11px] font-semibold text-ink-secondary">
                      <Phone className="h-3.5 w-3.5 text-brand-primary" />
                      Phone
                    </p>
                    <a
                      href={`tel:${previewRow.escorting_teacher_phone}`}
                      className="mt-1 block font-mono text-sm font-bold text-brand-primary hover:underline"
                    >
                      {formatPhoneDisplay(previewRow.escorting_teacher_phone)}
                    </a>
                  </div>
                </div>

                {previewLoading ? (
                  <div className="flex items-center justify-center py-12 text-sm text-ink-secondary gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-brand-primary" />
                    Loading squad roster...
                  </div>
                ) : (
                  <>
                    <div>
                      <p className="mb-2 text-xs font-bold uppercase tracking-wider text-ink-secondary">
                        Starting 9 ({previewStarters.length})
                      </p>
                      <ul className="divide-y divide-line/70 rounded-xl border border-line bg-surface">
                        {previewStarters.map((p, idx) => (
                          <li
                            key={p.id}
                            className="flex items-center justify-between gap-2 px-3 py-2 text-sm"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-brand-tint font-mono text-[11px] font-bold text-brand-primary">
                                {idx + 1}
                              </span>
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-ink">{p.name}</p>
                                <p className="text-[11px] text-ink-secondary">
                                  Class {p.class}–{p.division}
                                </p>
                              </div>
                            </div>
                            <span className="shrink-0 font-mono text-[11px] text-ink-secondary">
                              #{p.register_number}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {previewSubs.length > 0 && (
                      <div>
                        <p className="mb-2 text-xs font-bold uppercase tracking-wider text-ink-secondary">
                          Substitutes ({previewSubs.length})
                        </p>
                        <ul className="divide-y divide-line/70 rounded-xl border border-line bg-surface">
                          {previewSubs.map((p, idx) => (
                            <li
                              key={p.id}
                              className="flex items-center justify-between gap-2 px-3 py-2 text-sm"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-surface-subtle font-mono text-[11px] font-bold text-ink-secondary">
                                  S{idx + 1}
                                </span>
                                <div className="min-w-0">
                                  <p className="truncate font-semibold text-ink">{p.name}</p>
                                  <p className="text-[11px] text-ink-secondary">
                                    Class {p.class}–{p.division}
                                  </p>
                                </div>
                              </div>
                              <span className="shrink-0 font-mono text-[11px] text-ink-secondary">
                                #{p.register_number}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="border-t border-line bg-surface p-4 space-y-2">
                {canMutate && (
                  <Button
                    variant={previewRow.payment_status === "paid" ? "outline" : "secondary"}
                    size="sm"
                    className="w-full"
                    disabled={payBusyId === previewRow.id || !paymentTrackingReady}
                    onClick={() =>
                      updatePaymentStatus(
                        previewRow.id,
                        previewRow.payment_status === "paid" ? "unpaid" : "paid"
                      )
                    }
                  >
                    {payBusyId === previewRow.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <IndianRupee className="h-4 w-4" aria-hidden="true" />
                    )}
                    {previewRow.payment_status === "paid"
                      ? `Paid${previewRow.paid_at ? ` (${formatDateOnly(previewRow.paid_at)})` : ""} — Mark as Not Paid`
                      : "Mark Team as Paid"}
                  </Button>
                )}
                {canMutate && (
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      variant="success"
                      size="sm"
                      disabled={busyId === previewRow.id || previewRow.status === "approved"}
                      onClick={() => updateStatus(previewRow.id, "approved")}
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Approve
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-warning border-warning/35 hover:bg-warning-tint"
                      disabled={busyId === previewRow.id || previewRow.status === "rejected"}
                      onClick={() => updateStatus(previewRow.id, "rejected")}
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                      Reject
                    </Button>
                  </div>
                )}
                <Button asChild variant="secondary" size="sm" className="w-full">
                  <Link href={`/admin/registrations/${previewRow.id}`}>
                    Open Full Dossier / Edit / Print
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      {/* Delete Confirmation Dialog */}
      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete registration?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes <strong>{deleteTarget?.school_name}</strong> (
              <span className="font-mono">{deleteTarget?.registration_number}</span>)
              and all registered players. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>
              Delete Registration
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
