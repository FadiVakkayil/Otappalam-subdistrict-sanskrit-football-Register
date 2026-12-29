"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Edit3,
  Loader2,
  Phone,
  School,
  Send,
  UserCheck,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { StepProgress } from "./step-progress";
import {
  useRegistrationWizard,
  type FormSubStep,
} from "./registration-wizard-context";
import { isBlankDraftPlayer } from "./player-card";
import { CATEGORY_LABELS, ELIGIBLE_CLASSES } from "@/lib/constants/schools";
import { ML_COPY } from "@/lib/constants/malayalam";
import { normalizeIndianPhone } from "@/lib/validation/registration";
import { formatPhoneDisplay } from "@/lib/utils";
import type { TournamentCategory } from "@/lib/types/database";

export function ReviewClient({
  serverCategory,
}: {
  serverCategory: TournamentCategory;
}) {
  const router = useRouter();
  const {
    draft,
    isHydrated,
    setActiveSubStep,
    setFinalConfirmation,
    resetDraft,
  } = useRegistrationWizard();
  const [submitting, setSubmitting] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const category = draft.category ?? serverCategory;
  const categoryInfo = CATEGORY_LABELS[category];

  // Keep only non-blank optional substitutes
  const activeSubstitutes = useMemo(
    () => draft.substitute_players.filter((p) => !isBlankDraftPlayer(p)),
    [draft.substitute_players]
  );

  // Explicit diagnostics instead of a generic false error
  const validationIssues = useMemo(() => {
    const issues: Array<{ label: string; step: FormSubStep }> = [];
    const allowed = ELIGIBLE_CLASSES[category];

    if (!draft.school_id) {
      issues.push({ label: "School name is not selected", step: "school" });
    }
    if (draft.escorting_teacher_name.trim().length < 2) {
      issues.push({
        label: "Escorting teacher name is missing",
        step: "school",
      });
    }
    if (!/^[6-9][0-9]{9}$/.test(normalizeIndianPhone(draft.escorting_teacher_phone))) {
      issues.push({
        label: "Escorting teacher phone number is invalid",
        step: "school",
      });
    }

    draft.starting_players.forEach((p, idx) => {
      if (
        p.name.trim().length < 2 ||
        !p.class ||
        !allowed.includes(Number(p.class)) ||
        p.division.trim().length < 1 ||
        p.register_number.trim().length < 1
      ) {
        issues.push({
          label: `Starting Player ${idx + 1} has incomplete details`,
          step: "starting",
        });
      }
    });

    activeSubstitutes.forEach((p, idx) => {
      if (
        p.name.trim().length < 2 ||
        !p.class ||
        !allowed.includes(Number(p.class)) ||
        p.division.trim().length < 1 ||
        p.register_number.trim().length < 1
      ) {
        issues.push({
          label: `Substitute slot "${p.name || `#${idx + 1}`}" is partially filled — complete or clear it`,
          step: "substitutes",
        });
      }
    });

    return issues;
  }, [category, draft, activeSubstitutes]);

  function jumpBackToStep(step: FormSubStep) {
    setActiveSubStep(step);
    router.push("/register/form");
  }

  // Wait for sessionStorage hydration before showing any missing-draft guard
  if (!isHydrated) {
    return (
      <div className="flex flex-col gap-6 pb-10">
        <StepProgress currentStep={5} />
        <Skeleton className="h-36 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (validationIssues.length > 0) {
    const firstStep = validationIssues[0].step;
    return (
      <div className="flex flex-col gap-6">
        <StepProgress currentStep={5} />
        <Card className="mx-auto max-w-lg p-8 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-warning-tint text-warning">
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="font-display text-lg font-bold text-ink">
            Squad details need attention
          </h1>
          <p className="mt-2 text-sm text-ink-secondary">
            All data you already entered is preserved. Please review:
          </p>
          <ul className="mt-4 space-y-1.5 rounded-xl border border-line bg-surface-subtle/60 p-4 text-left text-xs font-medium text-ink">
            {validationIssues.slice(0, 6).map((issue, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-warning" />
                <span>{issue.label}</span>
              </li>
            ))}
            {validationIssues.length > 6 && (
              <li className="text-ink-secondary">
                ...and {validationIssues.length - 6} more item(s).
              </li>
            )}
          </ul>
          <Button
            type="button"
            className="mt-6"
            onClick={() => jumpBackToStep(firstStep)}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Return to Registration Form
          </Button>
        </Card>
      </div>
    );
  }

  const totalPlayers = draft.starting_players.length + activeSubstitutes.length;
  const subLabel = activeSubstitutes.length === 1 ? "Sub" : "Subs";

  async function handleSubmit() {
    if (!draft.final_confirmation) {
      setErrorBanner(
        "Please tick the final confirmation checkbox before submitting."
      );
      return;
    }
    setErrorBanner(null);
    setSubmitting(true);

    try {
      const payload = {
        category,
        school_id: draft.school_id,
        escorting_teacher_name: draft.escorting_teacher_name.trim(),
        escorting_teacher_phone: draft.escorting_teacher_phone.trim(),
        terms_accepted: true as const,
        final_confirmation: true as const,
        starting_players: draft.starting_players.map((p) => ({
          name: p.name.trim(),
          class: Number(p.class),
          division: p.division.trim().toUpperCase(),
          register_number: p.register_number.trim(),
          player_type: "starting" as const,
        })),
        substitute_players: activeSubstitutes.map((p) => ({
          name: p.name.trim(),
          class: Number(p.class),
          division: p.division.trim().toUpperCase(),
          register_number: p.register_number.trim(),
          player_type: "substitute" as const,
        })),
      };

      const res = await fetch("/api/register/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        // Never clear the form on failure!
        const msg =
          data.error ||
          "Could not submit your registration. Please review your details and try again.";
        setErrorBanner(msg);
        toast.error(msg);
        return;
      }

      const regNumber = data.registration?.registration_number;
      toast.success("Registration submitted successfully!");
      resetDraft();
      router.push(`/register/confirmation/${encodeURIComponent(regNumber)}`);
    } catch {
      const msg =
        "Network error while submitting. Your form data is preserved — please try again.";
      setErrorBanner(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-6 pb-10">
      <StepProgress currentStep={5} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            lang="ml"
            className="font-ml text-2xl font-bold text-ink sm:text-3xl"
          >
            {ML_COPY.reviewTitle}
          </h1>
          <p lang="ml" className="font-ml mt-1 text-sm text-ink-secondary">
            {ML_COPY.reviewSubtitle}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => jumpBackToStep("school")}
        >
          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
          Edit Details
        </Button>
      </div>

      {errorBanner && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-error/30 bg-error-tint p-4 text-sm font-medium text-[#a32227]"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <p className="font-ml leading-relaxed">{errorBanner}</p>
        </div>
      )}

      {/* School & Meta Summary */}
      <Card>
        <CardHeader className="border-b border-line/70 flex-row items-center justify-between gap-4 space-y-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-tint text-brand-primary">
              <School className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <CardTitle className="truncate">{draft.school_name}</CardTitle>
              <CardDescription lang="ml" className="font-ml">
                {categoryInfo.ml} · {categoryInfo.classes}
              </CardDescription>
            </div>
          </div>
          <Badge variant="success" className="shrink-0">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Terms Accepted
          </Badge>
        </CardHeader>

        <CardContent className="pt-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-line bg-surface-subtle/60 p-3.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-secondary">
                <UserCheck
                  className="h-3.5 w-3.5 text-brand-primary"
                  aria-hidden="true"
                />
                Escorting Teacher
              </p>
              <p className="mt-1 font-semibold text-ink">
                {draft.escorting_teacher_name}
              </p>
            </div>
            <div className="rounded-xl border border-line bg-surface-subtle/60 p-3.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-secondary">
                <Phone
                  className="h-3.5 w-3.5 text-brand-primary"
                  aria-hidden="true"
                />
                Contact Number
              </p>
              <p className="mt-1 font-mono font-semibold text-ink">
                {formatPhoneDisplay(draft.escorting_teacher_phone)}
              </p>
            </div>
            <div className="rounded-xl border border-line bg-surface-subtle/60 p-3.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-secondary">
                <Users
                  className="h-3.5 w-3.5 text-brand-primary"
                  aria-hidden="true"
                />
                Total Squad Size
              </p>
              <p className="mt-1 font-mono font-bold text-brand-primary">
                {totalPlayers} Players ({draft.starting_players.length} +{" "}
                {activeSubstitutes.length} {subLabel})
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Starting 9 */}
      <Card>
        <CardHeader className="border-b border-line/70 py-4 flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">Starting 9 Players</CardTitle>
          <div className="flex items-center gap-2">
            <Badge variant="default">
              {draft.starting_players.length} Players
            </Badge>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => jumpBackToStep("starting")}
            >
              Edit
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface-subtle/70 border-b border-line">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-bold uppercase text-ink-secondary w-12">
                    #
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold uppercase text-ink-secondary">
                    Player Name
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold uppercase text-ink-secondary">
                    Class / Div
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold uppercase text-ink-secondary">
                    Register No.
                  </th>
                </tr>
              </thead>
              <tbody>
                {draft.starting_players.map((p, idx) => (
                  <tr
                    key={`rev-s-${idx}`}
                    className="border-b border-line/60 last:border-0"
                  >
                    <td className="px-4 py-3 font-mono font-bold text-brand-primary">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-3 font-semibold text-ink">
                      {p.name}
                    </td>
                    <td className="px-4 py-3 text-ink-secondary">
                      Class {p.class} – {p.division.toUpperCase()}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-ink">
                      {p.register_number}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="divide-y divide-line/70 sm:hidden">
            {draft.starting_players.map((p, idx) => (
              <li
                key={`rev-ms-${idx}`}
                className="flex items-center justify-between gap-3 px-4 py-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-tint font-mono text-xs font-bold text-brand-primary">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-sm text-ink">
                      {p.name}
                    </p>
                    <p className="text-xs text-ink-secondary">
                      Class {p.class} – {p.division.toUpperCase()}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 font-mono text-xs font-semibold text-ink-secondary">
                  #{p.register_number}
                </span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {/* Substitutes */}
      {activeSubstitutes.length > 0 && (
        <Card>
          <CardHeader className="border-b border-line/70 py-4 flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Substitute Players</CardTitle>
            <div className="flex items-center gap-2">
              <Badge variant="neutral">
                {activeSubstitutes.length}{" "}
                {activeSubstitutes.length === 1 ? "Player" : "Players"}
              </Badge>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => jumpBackToStep("substitutes")}
              >
                Edit
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-surface-subtle/70 border-b border-line">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-bold uppercase text-ink-secondary w-12">
                      #
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-bold uppercase text-ink-secondary">
                      Player Name
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-bold uppercase text-ink-secondary">
                      Class / Div
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-bold uppercase text-ink-secondary">
                      Register No.
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {activeSubstitutes.map((p, idx) => (
                    <tr
                      key={`rev-sub-${idx}`}
                      className="border-b border-line/60 last:border-0"
                    >
                      <td className="px-4 py-3 font-mono font-semibold text-ink-secondary">
                        S{idx + 1}
                      </td>
                      <td className="px-4 py-3 font-semibold text-ink">
                        {p.name}
                      </td>
                      <td className="px-4 py-3 text-ink-secondary">
                        Class {p.class} – {p.division.toUpperCase()}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-ink">
                        {p.register_number}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="divide-y divide-line/70 sm:hidden">
              {activeSubstitutes.map((p, idx) => (
                <li
                  key={`rev-msub-${idx}`}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface-subtle font-mono text-xs font-bold text-ink-secondary">
                      S{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-sm text-ink">
                        {p.name}
                      </p>
                      <p className="text-xs text-ink-secondary">
                        Class {p.class} – {p.division.toUpperCase()}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-semibold text-ink-secondary">
                    #{p.register_number}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Final Confirmation Checkbox */}
      <label
        htmlFor="final-confirm-checkbox"
        className="flex cursor-pointer items-start gap-3.5 rounded-2xl border-2 border-line-strong bg-brand-tint/45 p-4 sm:p-5 transition-colors hover:border-brand-primary/60 has-[[data-state=checked]]:border-brand-primary has-[[data-state=checked]]:bg-brand-tint"
      >
        <Checkbox
          id="final-confirm-checkbox"
          checked={draft.final_confirmation}
          onCheckedChange={(checked) => {
            setFinalConfirmation(checked === true);
            if (checked === true) setErrorBanner(null);
          }}
          className="mt-1"
        />
        <span
          lang="ml"
          className="font-ml text-sm font-semibold text-ink leading-[1.7]"
        >
          {ML_COPY.finalConfirmCheckbox}
        </span>
      </label>

      {/* Actions */}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="w-full sm:w-auto"
          disabled={submitting}
          onClick={() => jumpBackToStep("substitutes")}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span lang="ml" className="font-ml">
            {ML_COPY.backBtn}
          </span>
        </Button>

        <Button
          type="button"
          size="xl"
          variant="success"
          disabled={!draft.final_confirmation || submitting}
          onClick={handleSubmit}
          className="w-full sm:w-auto min-w-[260px]"
        >
          {submitting ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              <span lang="ml" className="font-ml">
                {ML_COPY.submitting}
              </span>
            </>
          ) : (
            <>
              <Send className="h-4 w-4" aria-hidden="true" />
              <span lang="ml" className="font-ml">
                {ML_COPY.submitRegistration}
              </span>
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
