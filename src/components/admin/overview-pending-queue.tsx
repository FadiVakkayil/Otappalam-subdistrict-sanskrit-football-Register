"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCheck, CheckCircle2, Eye, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CategoryBadge } from "@/components/brand/category-badge";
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
import { formatDateOnly } from "@/lib/utils";
import type { TournamentCategory } from "@/lib/types/database";

export interface PendingQueueItem {
  id: string;
  registration_number: string;
  school_name: string;
  category: TournamentCategory;
  escorting_teacher_name: string;
  submitted_at: string;
  player_count: number;
}

export function OverviewPendingQueue({
  initialItems,
  allPendingIds,
  canApprove,
}: {
  initialItems: PendingQueueItem[];
  allPendingIds: string[];
  canApprove: boolean;
}) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [remainingIds, setRemainingIds] = useState(allPendingIds);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [confirmAllOpen, setConfirmAllOpen] = useState(false);

  async function approveOne(item: PendingQueueItem) {
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/admin/registrations/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "approved" }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Could not approve registration.");
        return;
      }
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      setRemainingIds((prev) => prev.filter((id) => id !== item.id));
      toast.success(`Approved ${item.school_name}`);
      router.refresh();
    } catch {
      toast.error("Network error.");
    } finally {
      setBusyId(null);
    }
  }

  async function approveAll() {
    if (remainingIds.length === 0) return;
    setBulkBusy(true);
    try {
      const res = await fetch("/api/admin/registrations/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: remainingIds, status: "approved" }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Bulk approval failed.");
        return;
      }
      toast.success(`Approved ${json.count} pending registrations!`);
      setItems([]);
      setRemainingIds([]);
      setConfirmAllOpen(false);
      router.refresh();
    } catch {
      toast.error("Network error.");
    } finally {
      setBulkBusy(false);
    }
  }

  if (remainingIds.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-success/35 bg-success-tint/35 px-6 py-10 text-center">
        <div className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-2xl bg-success-tint text-success">
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="font-display text-sm font-bold text-ink">
          All registrations reviewed
        </p>
        <p className="mt-1 text-xs text-ink-secondary">
          No pending approvals left. You&apos;re ready to generate knockout brackets.
        </p>
        <Button asChild size="sm" variant="secondary" className="mt-4">
          <Link href="/admin/fixtures">Open Fixture Generator</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {canApprove && remainingIds.length > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-warning/25 bg-warning-tint/60 px-3.5 py-2.5">
          <span className="text-xs font-semibold text-[#7c4303]">
            <strong>{remainingIds.length}</strong> schools awaiting your approval
          </span>
          <Button
            size="sm"
            variant="success"
            className="h-8 text-xs"
            disabled={bulkBusy}
            onClick={() => setConfirmAllOpen(true)}
          >
            {bulkBusy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            Approve All ({remainingIds.length})
          </Button>
        </div>
      )}

      <ul className="divide-y divide-line/80 overflow-hidden rounded-xl border border-line bg-surface">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-brand-tint/30"
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/admin/registrations/${item.id}`}
                  className="truncate text-sm font-bold text-ink hover:text-brand-primary"
                >
                  {item.school_name}
                </Link>
                <CategoryBadge category={item.category} />
              </div>
              <p className="mt-0.5 text-xs text-ink-secondary">
                <span className="font-mono">{item.registration_number}</span>
                {" · "}
                {item.escorting_teacher_name}
                {" · "}
                {item.player_count} players
                {" · "}
                {formatDateOnly(item.submitted_at)}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <Button asChild variant="outline" size="sm" className="h-8 px-2.5 text-xs">
                <Link href={`/admin/registrations/${item.id}`}>
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  Inspect
                </Link>
              </Button>
              {canApprove && (
                <Button
                  size="sm"
                  variant="success"
                  className="h-8 px-2.5 text-xs"
                  disabled={busyId === item.id || bulkBusy}
                  onClick={() => approveOne(item)}
                >
                  {busyId === item.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Approve
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>

      <AlertDialog open={confirmAllOpen} onOpenChange={setConfirmAllOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Approve all {remainingIds.length} pending schools?</AlertDialogTitle>
            <AlertDialogDescription>
              This marks all {remainingIds.length} currently pending registrations as{" "}
              <strong>Approved</strong> in one audited action so they are ready for knockout fixture generation.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={approveAll}
              className="bg-success hover:bg-[#128958]"
            >
              Approve All Pending
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
