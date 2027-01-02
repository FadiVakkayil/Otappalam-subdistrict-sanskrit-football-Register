"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Lock, Unlock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

export function RegistrationToggleButton({
  registrationOpen,
  variant = "button",
}: {
  registrationOpen: boolean;
  variant?: "pill" | "button";
}) {
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const nextOpen = !registrationOpen;

  async function handleConfirm() {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ registration_open: nextOpen }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Could not update registration status.");
        return;
      }
      setConfirmOpen(false);
      toast.success(
        nextOpen
          ? "Registrations are now OPEN for schools."
          : "Registrations are now CLOSED. Schools can no longer register."
      );
      router.refresh();
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      {variant === "pill" ? (
        <button
          type="button"
          onClick={() => setConfirmOpen(true)}
          title={
            registrationOpen
              ? "Click to close school registrations"
              : "Click to reopen school registrations"
          }
          aria-label={
            registrationOpen
              ? "Registrations open. Click to close registrations."
              : "Registrations closed. Click to open registrations."
          }
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer active:scale-95",
            registrationOpen
              ? "border-success/25 bg-success-tint text-[#0e7c4f] hover:border-success/50"
              : "border-error/25 bg-error-tint text-[#b92d32] hover:border-error/50"
          )}
        >
          <span
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              registrationOpen ? "bg-success" : "bg-error"
            )}
            aria-hidden="true"
          />
          <span className="hidden sm:inline">
            {registrationOpen ? "Reg Open" : "Reg Closed"}
          </span>
          <span className="sm:hidden">{registrationOpen ? "Open" : "Closed"}</span>
        </button>
      ) : (
        <Button
          type="button"
          size="sm"
          variant={registrationOpen ? "outline" : "success"}
          className={cn(
            registrationOpen &&
              "border-error/30 text-error hover:bg-error-tint hover:text-error hover:border-error/50"
          )}
          onClick={() => setConfirmOpen(true)}
        >
          {registrationOpen ? (
            <>
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Close Registration
            </>
          ) : (
            <>
              <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
              Open Registration
            </>
          )}
        </Button>
      )}

      <AlertDialog
        open={confirmOpen}
        onOpenChange={(open) => {
          if (!saving) setConfirmOpen(open);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {registrationOpen
                ? "Close school registrations?"
                : "Reopen school registrations?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {registrationOpen
                ? "Schools will immediately see a Malayalam closure notice and will be blocked from opening the form or submitting new teams. Already registered teams can still view and print their receipts, and you can reopen anytime."
                : "Schools with the registration access password will immediately be able to enter and submit new team registrations again."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Cancel</AlertDialogCancel>
            <Button
              type="button"
              variant={registrationOpen ? "destructive" : "success"}
              disabled={saving}
              onClick={handleConfirm}
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Saving...
                </>
              ) : registrationOpen ? (
                <>
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  Close Registrations
                </>
              ) : (
                <>
                  <Unlock className="h-4 w-4" aria-hidden="true" />
                  Open Registrations
                </>
              )}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
