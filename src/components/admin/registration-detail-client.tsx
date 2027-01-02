"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Edit3,
  IndianRupee,
  Loader2,
  Phone,
  Plus,
  Printer,
  Trash2,
  UserCheck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { BrandLogo } from "@/components/brand/brand-logo";
import {
  CATEGORY_LABELS,
  ELIGIBLE_CLASSES,
  MAX_SUBSTITUTES_COUNT,
} from "@/lib/constants/schools";
import { formatDateTime, formatPhoneDisplay } from "@/lib/utils";
import type {
  AdminRole,
  PaymentStatus,
  Player,
  RegistrationStatus,
  TournamentCategory,
} from "@/lib/types/database";

interface DetailData {
  id: string;
  registration_number: string;
  category: TournamentCategory;
  school_name: string;
  escorting_teacher_name: string;
  escorting_teacher_phone: string;
  status: RegistrationStatus;
  payment_status: PaymentStatus;
  paid_at: string | null;
  paymentTrackingReady?: boolean;
  submitted_at: string;
  tournamentName: string;
  tournamentYear: number;
  players: Player[];
}

export function RegistrationDetailClient({
  data,
  adminRole,
}: {
  data: DetailData;
  adminRole: AdminRole;
}) {
  const router = useRouter();
  const canMutate = adminRole === "super_admin" || adminRole === "admin";

  const [record, setRecord] = useState(data);
  const [busy, setBusy] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  // Edit form draft
  const [teacherName, setTeacherName] = useState(record.escorting_teacher_name);
  const [teacherPhone, setTeacherPhone] = useState(record.escorting_teacher_phone);
  const [statusDraft, setStatusDraft] = useState<RegistrationStatus>(record.status);
  const [playersDraft, setPlayersDraft] = useState<
    Array<{
      id: string;
      name: string;
      class: string;
      division: string;
      register_number: string;
      player_type: "starting" | "substitute";
    }>
  >([]);

  const starters = record.players.filter((p) => p.player_type === "starting");
  const subs = record.players.filter((p) => p.player_type === "substitute");
  const classes = ELIGIBLE_CLASSES[record.category];
  const cat = CATEGORY_LABELS[record.category];

  function openEdit() {
    setTeacherName(record.escorting_teacher_name);
    setTeacherPhone(record.escorting_teacher_phone);
    setStatusDraft(record.status);
    setPlayersDraft(
      record.players.map((p) => ({
        id: p.id,
        name: p.name,
        class: String(p.class),
        division: p.division,
        register_number: p.register_number,
        player_type: p.player_type,
      }))
    );
    setEditOpen(true);
  }

  async function handlePaymentToggle() {
    const nextPayment: PaymentStatus =
      record.payment_status === "paid" ? "unpaid" : "paid";
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/registrations/${record.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payment_status: nextPayment }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Failed to update payment status.");
        return;
      }
      setRecord((prev) => ({
        ...prev,
        payment_status: nextPayment,
        paid_at: json.paid_at ?? null,
      }));
      toast.success(
        nextPayment === "paid" ? "Marked as Paid." : "Marked as Not Paid."
      );
      router.refresh();
    } catch {
      toast.error("Network error.");
    } finally {
      setBusy(false);
    }
  }

  async function handleStatusChange(nextStatus: RegistrationStatus) {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/registrations/${record.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Failed to update status.");
        return;
      }
      setRecord((prev) => ({ ...prev, status: nextStatus }));
      toast.success(`Registration marked as ${nextStatus}.`);
      router.refresh();
    } catch {
      toast.error("Network error.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveEdit() {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/registrations/${record.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          escorting_teacher_name: teacherName,
          escorting_teacher_phone: teacherPhone,
          status: statusDraft,
          players: playersDraft.map((p) => ({
            id: p.id || "",
            name: p.name,
            class: Number(p.class),
            division: p.division,
            register_number: p.register_number,
            player_type: p.player_type,
          })),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Could not save edits.");
        return;
      }
      toast.success("Registration updated successfully.");
      setEditOpen(false);
      // Refetch updated details cleanly
      const refreshed = await fetch(`/api/admin/registrations/${record.id}`);
      if (refreshed.ok) {
        const rd = await refreshed.json();
        setRecord((prev) => ({
          ...prev,
          escorting_teacher_name: rd.registration.escorting_teacher_name,
          escorting_teacher_phone: rd.registration.escorting_teacher_phone,
          status: rd.registration.status,
          players: rd.players,
        }));
      }
      router.refresh();
    } catch {
      toast.error("Network error.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/registrations/${record.id}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Could not delete registration.");
        return;
      }
      toast.success("Registration deleted.");
      router.push("/admin/registrations");
      router.refresh();
    } catch {
      toast.error("Network error.");
    } finally {
      setBusy(false);
    }
  }

  const editSubCount = playersDraft.filter(
    (p) => p.player_type === "substitute"
  ).length;

  return (
    <div className="space-y-6">
      {/* Top Action Bar (hidden on print) */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <Button asChild variant="outline" size="sm">
          <Link href="/admin/registrations">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Registrations
          </Link>
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" aria-hidden="true" />
            Print Dossier
          </Button>
          {canMutate && (
            <>
              <Button
                variant={record.payment_status === "paid" ? "outline" : "secondary"}
                size="sm"
                disabled={busy || record.paymentTrackingReady === false}
                onClick={handlePaymentToggle}
              >
                <IndianRupee className="h-4 w-4" aria-hidden="true" />
                {record.payment_status === "paid" ? "Mark Unpaid" : "Mark Paid"}
              </Button>
              <Button variant="secondary" size="sm" onClick={openEdit}>
                <Edit3 className="h-4 w-4" aria-hidden="true" />
                Edit Details
              </Button>
              {record.status !== "approved" && (
                <Button
                  variant="success"
                  size="sm"
                  disabled={busy}
                  onClick={() => handleStatusChange("approved")}
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Approve
                </Button>
              )}
              {record.status !== "rejected" && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  className="text-warning border-warning/30 hover:bg-warning-tint"
                  onClick={() => handleStatusChange("rejected")}
                >
                  <XCircle className="h-4 w-4" aria-hidden="true" />
                  Reject
                </Button>
              )}
              <Button
                variant="destructive"
                size="sm"
                disabled={busy}
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Delete
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Printable School Dossier */}
      <Card className="overflow-hidden">
        <CardHeader className="border-b border-line bg-gradient-to-r from-[#EAF5FF] to-[#F7FBFF]">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <BrandLogo size="md" className="hidden print:inline-flex" />
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <CategoryBadge category={record.category} />
                  <RegistrationStatusBadge status={record.status} />
                  <PaymentStatusBadge status={record.payment_status} />
                </div>
                <CardTitle className="text-xl sm:text-2xl">
                  {record.school_name}
                </CardTitle>
                <p className="mt-1 text-xs text-ink-secondary">
                  {record.tournamentName} ({record.tournamentYear}) · {cat.classes}
                </p>
              </div>
            </div>
            <div className="rounded-xl border border-brand-soft bg-surface px-4 py-2 text-right">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                Registration ID
              </p>
              <p className="font-mono text-base font-extrabold text-brand-primary">
                {record.registration_number}
              </p>
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-6 space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-line bg-surface-subtle/60 p-4">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-secondary">
                <UserCheck className="h-3.5 w-3.5 text-brand-primary" />
                Escorting Teacher
              </p>
              <p className="mt-1 font-bold text-ink">
                {record.escorting_teacher_name}
              </p>
            </div>
            <div className="rounded-xl border border-line bg-surface-subtle/60 p-4">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-secondary">
                <Phone className="h-3.5 w-3.5 text-brand-primary" />
                Teacher Phone
              </p>
              <p className="mt-1 font-mono font-bold text-ink">
                {formatPhoneDisplay(record.escorting_teacher_phone)}
              </p>
            </div>
            <div className="rounded-xl border border-line bg-surface-subtle/60 p-4">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-secondary">
                <IndianRupee className="h-3.5 w-3.5 text-brand-primary" />
                Payment Status
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <PaymentStatusBadge status={record.payment_status} />
                {record.paid_at && (
                  <span className="text-[11px] text-ink-secondary">
                    {formatDateTime(record.paid_at)}
                  </span>
                )}
              </div>
            </div>
            <div className="rounded-xl border border-line bg-surface-subtle/60 p-4">
              <p className="text-xs font-semibold text-ink-secondary">
                Submitted On
              </p>
              <p className="mt-1 text-sm font-semibold text-ink">
                {formatDateTime(record.submitted_at)}
              </p>
            </div>
          </div>

          {/* Starting 9 */}
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="font-display text-sm font-bold uppercase tracking-wider text-ink">
                Starting 9 Players
              </h2>
              <Badge variant="default">{starters.length}</Badge>
            </div>
            <div className="overflow-x-auto rounded-xl border border-line">
              <table className="w-full text-sm">
                <thead className="bg-surface-subtle border-b border-line">
                  <tr>
                    <th className="px-4 py-2.5 text-left text-xs font-bold uppercase text-ink-secondary w-12">
                      #
                    </th>
                    <th className="px-4 py-2.5 text-left text-xs font-bold uppercase text-ink-secondary">
                      Name
                    </th>
                    <th className="px-4 py-2.5 text-left text-xs font-bold uppercase text-ink-secondary">
                      Class / Div
                    </th>
                    <th className="px-4 py-2.5 text-left text-xs font-bold uppercase text-ink-secondary">
                      Register No.
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {starters.map((p, idx) => (
                    <tr key={p.id} className="border-b border-line/70 last:border-0">
                      <td className="px-4 py-2.5 font-mono font-bold text-brand-primary">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-ink">{p.name}</td>
                      <td className="px-4 py-2.5 text-ink-secondary">
                        Class {p.class} – {p.division}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs text-ink">
                        {p.register_number}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Substitutes */}
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="font-display text-sm font-bold uppercase tracking-wider text-ink">
                Substitute Players
              </h2>
              <Badge variant="neutral">{subs.length}</Badge>
            </div>
            {subs.length === 0 ? (
              <p className="rounded-xl border border-dashed border-line-strong p-4 text-sm text-ink-secondary">
                No substitutes registered for this team.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-line">
                <table className="w-full text-sm">
                  <thead className="bg-surface-subtle border-b border-line">
                    <tr>
                      <th className="px-4 py-2.5 text-left text-xs font-bold uppercase text-ink-secondary w-12">
                        #
                      </th>
                      <th className="px-4 py-2.5 text-left text-xs font-bold uppercase text-ink-secondary">
                        Name
                      </th>
                      <th className="px-4 py-2.5 text-left text-xs font-bold uppercase text-ink-secondary">
                        Class / Div
                      </th>
                      <th className="px-4 py-2.5 text-left text-xs font-bold uppercase text-ink-secondary">
                        Register No.
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {subs.map((p, idx) => (
                      <tr key={p.id} className="border-b border-line/70 last:border-0">
                        <td className="px-4 py-2.5 font-mono font-semibold text-ink-secondary">
                          S{idx + 1}
                        </td>
                        <td className="px-4 py-2.5 font-semibold text-ink">{p.name}</td>
                        <td className="px-4 py-2.5 text-ink-secondary">
                          Class {p.class} – {p.division}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs text-ink">
                          {p.register_number}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Edit Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Edit Registration — {record.school_name}</DialogTitle>
            <DialogDescription>
              Update escorting teacher info, status, or correct player details.
              All edits are validated and logged.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Teacher Name</Label>
                <Input
                  value={teacherName}
                  onChange={(e) => setTeacherName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Teacher Phone</Label>
                <Input
                  value={teacherPhone}
                  onChange={(e) => setTeacherPhone(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select
                  value={statusDraft}
                  onValueChange={(v) => setStatusDraft(v as RegistrationStatus)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="approved">Approved</SelectItem>
                    <SelectItem value="rejected">Rejected</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2.5 max-h-[45vh] overflow-y-auto pr-1">
              <div className="flex items-center justify-between">
                <Label className="text-xs uppercase tracking-wider text-ink-secondary">
                  Squad Roster ({playersDraft.length} players)
                </Label>
                {editSubCount < MAX_SUBSTITUTES_COUNT && (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      setPlayersDraft((prev) => [
                        ...prev,
                        {
                          id: "",
                          name: "",
                          class: String(classes[0]),
                          division: "A",
                          register_number: "",
                          player_type: "substitute",
                        },
                      ])
                    }
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Sub
                  </Button>
                )}
              </div>

              {playersDraft.map((p, idx) => (
                <div
                  key={`${p.id || "new"}-${idx}`}
                  className="grid grid-cols-1 gap-2 rounded-xl border border-line bg-surface-subtle/50 p-3 sm:grid-cols-12 sm:items-center"
                >
                  <div className="sm:col-span-4">
                    <Input
                      value={p.name}
                      placeholder="Player name"
                      onChange={(e) => {
                        const next = [...playersDraft];
                        next[idx] = { ...next[idx], name: e.target.value };
                        setPlayersDraft(next);
                      }}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Select
                      value={p.class}
                      onValueChange={(v) => {
                        const next = [...playersDraft];
                        next[idx] = { ...next[idx], class: v };
                        setPlayersDraft(next);
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {classes.map((c) => (
                          <SelectItem key={c} value={String(c)}>
                            Class {c}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="sm:col-span-2">
                    <Input
                      value={p.division}
                      placeholder="Div"
                      onChange={(e) => {
                        const next = [...playersDraft];
                        next[idx] = {
                          ...next[idx],
                          division: e.target.value.toUpperCase(),
                        };
                        setPlayersDraft(next);
                      }}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Input
                      value={p.register_number}
                      placeholder="Reg #"
                      className="font-mono text-xs"
                      onChange={(e) => {
                        const next = [...playersDraft];
                        next[idx] = {
                          ...next[idx],
                          register_number: e.target.value,
                        };
                        setPlayersDraft(next);
                      }}
                    />
                  </div>
                  <div className="sm:col-span-2 flex items-center gap-1">
                    <Select
                      value={p.player_type}
                      onValueChange={(v) => {
                        const next = [...playersDraft];
                        next[idx] = {
                          ...next[idx],
                          player_type: v as "starting" | "substitute",
                        };
                        setPlayersDraft(next);
                      }}
                    >
                      <SelectTrigger className="text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="starting">Start</SelectItem>
                        <SelectItem value="substitute">Sub</SelectItem>
                      </SelectContent>
                    </Select>
                    {p.player_type === "substitute" && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="shrink-0 h-9 w-9 text-error"
                        aria-label="Remove substitute"
                        onClick={() =>
                          setPlayersDraft((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button disabled={busy} onClick={handleSaveEdit}>
              {busy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save Changes"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this registration?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes <strong>{record.school_name}</strong> and
              all {record.players.length} registered players.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
