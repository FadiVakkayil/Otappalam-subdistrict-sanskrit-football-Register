"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Phone,
  School,
  UserCheck,
  Users,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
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
  type DraftPlayer,
  type FormSubStep,
} from "./registration-wizard-context";
import { SchoolCombobox, type SchoolOption } from "./school-combobox";
import {
  isBlankDraftPlayer,
  PlayerCard,
  type PlayerFieldErrors,
} from "./player-card";
import {
  CATEGORY_LABELS,
  ELIGIBLE_CLASSES,
  MAX_SUBSTITUTES_COUNT,
  MAX_TOTAL_PLAYERS,
  STARTING_PLAYERS_COUNT,
} from "@/lib/constants/schools";
import { ML_COPY } from "@/lib/constants/malayalam";
import { normalizeIndianPhone } from "@/lib/validation/registration";
import type { TournamentCategory } from "@/lib/types/database";
import { cn } from "@/lib/utils";

const SUB_STEPS: { id: FormSubStep; label: string }[] = [
  { id: "school", label: "School Info" },
  { id: "starting", label: "Starting 9" },
  { id: "substitutes", label: "Substitutes" },
];

export function RegistrationFormClient({
  category,
  initialSchools,
}: {
  category: TournamentCategory;
  initialSchools: SchoolOption[];
}) {
  const router = useRouter();
  const {
    draft,
    isHydrated,
    setCategory,
    setActiveSubStep,
    updateSchoolInfo,
    updateStartingPlayer,
    updateSubstitutePlayer,
    clearSubstitute,
    flushDraft,
  } = useRegistrationWizard();

  const subStep = draft.activeSubStep;

  const [schoolErrors, setSchoolErrors] = useState<{
    school_id?: string;
    escorting_teacher_name?: string;
    escorting_teacher_phone?: string;
  }>({});
  const [startingErrors, setStartingErrors] = useState<PlayerFieldErrors[]>([]);
  const [substituteErrors, setSubstituteErrors] = useState<PlayerFieldErrors[]>([]);

  // Wait until sessionStorage hydration completes before syncing category
  useEffect(() => {
    if (!isHydrated) return;
    if (draft.category !== category) {
      setCategory(category);
    }
  }, [isHydrated, category, draft.category, setCategory]);

  // Compute live duplicate register numbers across starters + non-blank substitutes
  const duplicateRegNumbers = useMemo(() => {
    const counts = new Map<string, number>();
    const all = [
      ...draft.starting_players,
      ...draft.substitute_players.filter((p) => !isBlankDraftPlayer(p)),
    ];
    for (const p of all) {
      const key = p.register_number.trim().toLowerCase();
      if (!key) continue;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const dups = new Set<string>();
    for (const [k, count] of counts.entries()) {
      if (count > 1) dups.add(k);
    }
    return dups;
  }, [draft.starting_players, draft.substitute_players]);

  const filledStartersCount = useMemo(
    () =>
      draft.starting_players.filter(
        (p) =>
          p.name.trim().length >= 2 &&
          p.class !== "" &&
          p.division.trim().length >= 1 &&
          p.register_number.trim().length >= 1
      ).length,
    [draft.starting_players]
  );

  const filledSubsCount = useMemo(
    () =>
      draft.substitute_players.filter(
        (p) =>
          p.name.trim().length >= 2 &&
          p.class !== "" &&
          p.division.trim().length >= 1 &&
          p.register_number.trim().length >= 1
      ).length,
    [draft.substitute_players]
  );

  const totalRegisteredCount = filledStartersCount + filledSubsCount;

  function validateSchoolStep(): boolean {
    const errs: typeof schoolErrors = {};
    if (!draft.school_id) {
      errs.school_id = "Please select your school from the dropdown.";
    }
    if (draft.escorting_teacher_name.trim().length < 2) {
      errs.escorting_teacher_name = "Escorting teacher name is required.";
    }
    const normalizedPhone = normalizeIndianPhone(draft.escorting_teacher_phone);
    if (!/^[6-9][0-9]{9}$/.test(normalizedPhone)) {
      errs.escorting_teacher_phone =
        "Enter a valid 10-digit mobile number (e.g. 9847012345).";
    }
    setSchoolErrors(errs);
    return Object.keys(errs).length === 0;
  }

  function validatePlayerList(
    players: DraftPlayer[],
    otherRegKeys: Set<string>,
    allowBlank: boolean
  ): { valid: boolean; errors: PlayerFieldErrors[] } {
    const allowed = ELIGIBLE_CLASSES[category];
    const seen = new Set<string>(otherRegKeys);
    let valid = true;

    const errors: PlayerFieldErrors[] = players.map((p) => {
      if (allowBlank && isBlankDraftPlayer(p)) {
        return {};
      }
      const e: PlayerFieldErrors = {};
      if (p.name.trim().length < 2) {
        e.name = "Enter player's full name.";
        valid = false;
      }
      const clsNum = Number(p.class);
      if (!p.class || !allowed.includes(clsNum)) {
        e.class = `Select ${allowed.join("/")}.`;
        valid = false;
      }
      if (p.division.trim().length < 1) {
        e.division = "Required.";
        valid = false;
      }
      const regKey = p.register_number.trim().toLowerCase();
      if (!regKey) {
        e.register_number = "Register no. required.";
        valid = false;
      } else if (seen.has(regKey)) {
        e.register_number = "Duplicate register number.";
        valid = false;
      } else {
        seen.add(regKey);
      }
      return e;
    });

    return { valid, errors };
  }

  function handleNextFromSchool() {
    if (!validateSchoolStep()) {
      toast.error("Please complete the school and teacher details.");
      return;
    }
    setActiveSubStep("starting");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleNextFromStarting() {
    const result = validatePlayerList(draft.starting_players, new Set(), false);
    setStartingErrors(result.errors);
    if (!result.valid) {
      toast.error("Please complete all 9 starting players without duplicates.");
      return;
    }
    setActiveSubStep("substitutes");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleProceedToReview() {
    const schoolOk = validateSchoolStep();
    if (!schoolOk) {
      setActiveSubStep("school");
      toast.error("Please check school and teacher information.");
      return;
    }

    const startRes = validatePlayerList(draft.starting_players, new Set(), false);
    setStartingErrors(startRes.errors);
    if (!startRes.valid) {
      setActiveSubStep("starting");
      toast.error("Please fix errors in the Starting 9 list.");
      return;
    }

    const startKeys = new Set(
      draft.starting_players
        .map((p) => p.register_number.trim().toLowerCase())
        .filter(Boolean)
    );
    const subRes = validatePlayerList(draft.substitute_players, startKeys, true);
    setSubstituteErrors(subRes.errors);
    if (!subRes.valid) {
      toast.error(
        "Complete all 4 fields for partially filled substitutes, or click Clear."
      );
      return;
    }

    flushDraft();
    router.push("/register/review");
  }

  if (!isHydrated) {
    return (
      <div className="flex flex-col gap-5 sm:gap-6 pb-10">
        <StepProgress currentStep={4} />
        <Skeleton className="h-14 w-full rounded-2xl" />
        <Skeleton className="h-12 w-full rounded-2xl" />
        <Skeleton className="h-72 w-full rounded-2xl" />
      </div>
    );
  }

  const categoryInfo = CATEGORY_LABELS[category];

  return (
    <div className="flex flex-col gap-5 sm:gap-6 pb-10">
      <StepProgress currentStep={4} />

      {/* Category banner + Live Player Counter */}
      <div className="sticky top-[65px] z-20 -mx-4 flex flex-wrap items-center justify-between gap-3 border-b border-line bg-canvas/95 px-4 py-3 backdrop-blur-md sm:mx-0 sm:rounded-2xl sm:border sm:bg-surface/95 sm:px-5 sm:shadow-sm">
        <div className="flex items-center gap-2.5 min-w-0">
          <Badge variant={category === "UP" ? "default" : "solid"}>
            {category}
          </Badge>
          <div className="min-w-0 leading-tight">
            <p className="font-ml truncate text-sm font-bold text-ink" lang="ml">
              {categoryInfo.ml}
            </p>
            <p className="text-[11px] font-medium text-ink-secondary">
              {categoryInfo.classes}
            </p>
          </div>
        </div>

        <div
          className="flex items-center gap-2 rounded-xl border border-brand-soft bg-brand-tint px-3.5 py-1.5"
          aria-live="polite"
        >
          <Users className="h-4 w-4 text-brand-primary" aria-hidden="true" />
          <span className="font-mono text-sm font-bold text-brand-primary tabular-nums">
            {totalRegisteredCount} / {MAX_TOTAL_PLAYERS}
          </span>
          <span className="hidden sm:inline text-xs font-medium text-ink-secondary">
            players registered
          </span>
        </div>
      </div>

      {/* Sub-step Tabs Indicator */}
      <div className="grid grid-cols-3 gap-2 rounded-2xl border border-line bg-surface p-1.5 shadow-sm">
        {SUB_STEPS.map((step, i) => {
          const active = subStep === step.id;
          return (
            <button
              key={step.id}
              type="button"
              onClick={() => {
                if (step.id === "school") setActiveSubStep("school");
                else if (step.id === "starting") {
                  if (validateSchoolStep()) setActiveSubStep("starting");
                  else toast.error("Complete school info first.");
                } else {
                  if (!validateSchoolStep()) {
                    setActiveSubStep("school");
                    toast.error("Complete school info first.");
                    return;
                  }
                  const res = validatePlayerList(
                    draft.starting_players,
                    new Set(),
                    false
                  );
                  setStartingErrors(res.errors);
                  if (res.valid) setActiveSubStep("substitutes");
                  else {
                    setActiveSubStep("starting");
                    toast.error("Complete all 9 starting players first.");
                  }
                }
              }}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-xs sm:text-sm font-semibold transition-all cursor-pointer",
                active
                  ? "bg-brand-primary text-white shadow-sm"
                  : "text-ink-secondary hover:bg-brand-tint hover:text-ink"
              )}
            >
              <span
                className={cn(
                  "flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold tabular-nums",
                  active
                    ? "bg-white/20 text-white"
                    : "bg-surface-subtle text-ink-secondary"
                )}
              >
                {i + 1}
              </span>
              <span className="truncate">{step.label}</span>
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        {subStep === "school" && (
          <motion.div
            key="school"
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 12 }}
            transition={{ duration: 0.22 }}
          >
            <Card>
              <CardHeader className="border-b border-line/70">
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-tint text-brand-primary">
                    <School className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <CardTitle lang="ml" className="font-ml text-xl">
                      {ML_COPY.schoolSectionTitle}
                    </CardTitle>
                    <CardDescription lang="ml" className="font-ml mt-0.5">
                      {ML_COPY.schoolSectionSubtitle}
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="pt-6 space-y-5">
                <div className="flex flex-col gap-1.5">
                  <Label className="flex h-6 items-center gap-1.5">
                    <span lang="ml" className="font-ml leading-none">
                      {ML_COPY.schoolNameLabel}
                    </span>
                    <span className="text-error">*</span>
                  </Label>
                  <SchoolCombobox
                    schools={initialSchools}
                    value={draft.school_id}
                    invalid={Boolean(schoolErrors.school_id)}
                    onSelect={(s) => {
                      updateSchoolInfo({ school_id: s.id, school_name: s.name });
                      setSchoolErrors((prev) => ({
                        ...prev,
                        school_id: undefined,
                      }));
                    }}
                  />
                  {initialSchools.length === 0 && (
                    <p className="text-xs font-medium text-warning">
                      No active schools are currently available for this category.
                      Please contact the tournament organizers.
                    </p>
                  )}
                  {schoolErrors.school_id && (
                    <p className="text-xs font-medium text-error">
                      {schoolErrors.school_id}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 items-start gap-5 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <Label
                      htmlFor="teacher-name"
                      className="flex h-6 items-center gap-1.5"
                    >
                      <UserCheck
                        className="h-4 w-4 shrink-0 text-ink-muted"
                        aria-hidden="true"
                      />
                      <span lang="ml" className="font-ml leading-none">
                        {ML_COPY.teacherNameLabel}
                      </span>
                      <span className="text-error">*</span>
                    </Label>
                    <Input
                      id="teacher-name"
                      value={draft.escorting_teacher_name}
                      onChange={(e) => {
                        updateSchoolInfo({
                          escorting_teacher_name: e.target.value,
                        });
                        if (schoolErrors.escorting_teacher_name) {
                          setSchoolErrors((prev) => ({
                            ...prev,
                            escorting_teacher_name: undefined,
                          }));
                        }
                      }}
                      placeholder="Full name of teacher"
                      aria-invalid={Boolean(schoolErrors.escorting_teacher_name)}
                      maxLength={120}
                    />
                    {schoolErrors.escorting_teacher_name && (
                      <p className="text-xs font-medium text-error">
                        {schoolErrors.escorting_teacher_name}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Label
                      htmlFor="teacher-phone"
                      className="flex h-6 items-center gap-1.5"
                    >
                      <Phone
                        className="h-4 w-4 shrink-0 text-ink-muted"
                        aria-hidden="true"
                      />
                      <span lang="ml" className="font-ml leading-none">
                        {ML_COPY.teacherPhoneLabel}
                      </span>
                      <span className="text-error">*</span>
                    </Label>
                    <Input
                      id="teacher-phone"
                      type="tel"
                      inputMode="tel"
                      value={draft.escorting_teacher_phone}
                      onChange={(e) => {
                        updateSchoolInfo({
                          escorting_teacher_phone: e.target.value,
                        });
                        if (schoolErrors.escorting_teacher_phone) {
                          setSchoolErrors((prev) => ({
                            ...prev,
                            escorting_teacher_phone: undefined,
                          }));
                        }
                      }}
                      placeholder="10-digit mobile number"
                      aria-invalid={Boolean(
                        schoolErrors.escorting_teacher_phone
                      )}
                      maxLength={15}
                    />
                    {schoolErrors.escorting_teacher_phone && (
                      <p className="text-xs font-medium text-error">
                        {schoolErrors.escorting_teacher_phone}
                      </p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
              <Button
                asChild
                variant="outline"
                size="lg"
                className="w-full sm:w-auto"
              >
                <Link href="/register/category">
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Change Category
                </Link>
              </Button>
              <Button
                type="button"
                size="lg"
                onClick={handleNextFromSchool}
                className="w-full sm:w-auto min-w-[200px]"
              >
                Continue to Starting 9
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </motion.div>
        )}

        {subStep === "starting" && (
          <motion.div
            key="starting"
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 12 }}
            transition={{ duration: 0.22 }}
            className="space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div>
                <h2 lang="ml" className="font-ml text-xl font-bold text-ink">
                  {ML_COPY.startingTitle}
                </h2>
                <p lang="ml" className="font-ml text-sm text-ink-secondary">
                  {ML_COPY.startingSubtitle}
                </p>
              </div>
              <Badge
                variant={
                  filledStartersCount === STARTING_PLAYERS_COUNT
                    ? "success"
                    : "default"
                }
                className="font-mono tabular-nums"
              >
                {filledStartersCount} / {STARTING_PLAYERS_COUNT} Complete
              </Badge>
            </div>

            <div className="space-y-3.5">
              {draft.starting_players.map((player, idx) => {
                const key = player.register_number.trim().toLowerCase();
                return (
                  <PlayerCard
                    key={`start-${idx}`}
                    index={idx}
                    type="starting"
                    category={category}
                    player={player}
                    errors={startingErrors[idx]}
                    isDuplicateRegNo={Boolean(
                      key && duplicateRegNumbers.has(key)
                    )}
                    onChange={(patch) => {
                      updateStartingPlayer(idx, patch);
                      setStartingErrors((prev) => {
                        if (!prev[idx]) return prev;
                        const next = [...prev];
                        next[idx] = {
                          ...next[idx],
                          ...(patch.name !== undefined
                            ? { name: undefined }
                            : {}),
                          ...(patch.class !== undefined
                            ? { class: undefined }
                            : {}),
                          ...(patch.division !== undefined
                            ? { division: undefined }
                            : {}),
                          ...(patch.register_number !== undefined
                            ? { register_number: undefined }
                            : {}),
                        };
                        return next;
                      });
                    }}
                  />
                );
              })}
            </div>

            <div className="pt-4 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={() => {
                  setActiveSubStep("school");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="w-full sm:w-auto"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back to School Info
              </Button>
              <Button
                type="button"
                size="lg"
                onClick={handleNextFromStarting}
                className="w-full sm:w-auto min-w-[210px]"
              >
                Continue to Substitutes
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </motion.div>
        )}

        {subStep === "substitutes" && (
          <motion.div
            key="substitutes"
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 12 }}
            transition={{ duration: 0.22 }}
            className="space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 px-1">
              <div>
                <h2 lang="ml" className="font-ml text-xl font-bold text-ink">
                  {ML_COPY.substitutesTitle}
                </h2>
                <p lang="ml" className="font-ml text-sm text-ink-secondary">
                  {ML_COPY.substitutesSubtitle}
                </p>
              </div>
              <Badge variant="neutral" className="font-mono tabular-nums">
                {filledSubsCount} / {MAX_SUBSTITUTES_COUNT} Filled (Optional)
              </Badge>
            </div>

            {/* Always show all 6 optional substitute slots directly */}
            <div className="space-y-3.5">
              {draft.substitute_players.map((player, idx) => {
                const key = player.register_number.trim().toLowerCase();
                return (
                  <PlayerCard
                    key={`sub-${idx}`}
                    index={idx}
                    type="substitute"
                    category={category}
                    player={player}
                    isOptional
                    errors={substituteErrors[idx]}
                    isDuplicateRegNo={Boolean(
                      key && duplicateRegNumbers.has(key)
                    )}
                    onChange={(patch) => {
                      updateSubstitutePlayer(idx, patch);
                      setSubstituteErrors((prev) => {
                        if (!prev[idx]) return prev;
                        const next = [...prev];
                        next[idx] = {
                          ...next[idx],
                          ...(patch.name !== undefined
                            ? { name: undefined }
                            : {}),
                          ...(patch.class !== undefined
                            ? { class: undefined }
                            : {}),
                          ...(patch.division !== undefined
                            ? { division: undefined }
                            : {}),
                          ...(patch.register_number !== undefined
                            ? { register_number: undefined }
                            : {}),
                        };
                        return next;
                      });
                    }}
                    onClear={() => {
                      clearSubstitute(idx);
                      setSubstituteErrors((prev) => {
                        const next = [...prev];
                        next[idx] = {};
                        return next;
                      });
                    }}
                  />
                );
              })}
            </div>

            <div className="pt-4 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={() => {
                  setActiveSubStep("starting");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="w-full sm:w-auto"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back to Starting 9
              </Button>
              <Button
                type="button"
                size="lg"
                onClick={handleProceedToReview}
                className="w-full sm:w-auto min-w-[210px]"
              >
                Review &amp; Submit
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
