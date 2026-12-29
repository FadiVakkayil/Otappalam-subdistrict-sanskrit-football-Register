"use client";

import { RotateCcw, User, AlertCircle, CheckCircle2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { ELIGIBLE_CLASSES } from "@/lib/constants/schools";
import { ML_COPY } from "@/lib/constants/malayalam";
import type { TournamentCategory } from "@/lib/types/database";
import type { DraftPlayer } from "./registration-wizard-context";

export interface PlayerFieldErrors {
  name?: string;
  class?: string;
  division?: string;
  register_number?: string;
}

export function isBlankDraftPlayer(p: DraftPlayer): boolean {
  return (
    p.name.trim() === "" &&
    p.class === "" &&
    p.division.trim() === "" &&
    p.register_number.trim() === ""
  );
}

export function PlayerCard({
  index,
  type,
  category,
  player,
  errors,
  isDuplicateRegNo,
  isOptional = false,
  onChange,
  onClear,
}: {
  index: number;
  type: "starting" | "substitute";
  category: TournamentCategory;
  player: DraftPlayer;
  errors?: PlayerFieldErrors;
  isDuplicateRegNo?: boolean;
  isOptional?: boolean;
  onChange: (patch: Partial<DraftPlayer>) => void;
  onClear?: () => void;
}) {
  const idPrefix = `${type}-${index}`;
  const classes = ELIGIBLE_CLASSES[category];
  const isBlank = isBlankDraftPlayer(player);
  const isComplete =
    player.name.trim().length >= 2 &&
    player.class !== "" &&
    player.division.trim().length >= 1 &&
    player.register_number.trim().length >= 1 &&
    !isDuplicateRegNo;

  const hasError = Boolean(
    errors?.name ||
      errors?.class ||
      errors?.division ||
      errors?.register_number ||
      isDuplicateRegNo
  );

  const reqMark = !isOptional || !isBlank;

  return (
    <div
      className={cn(
        "rounded-2xl border bg-surface p-4 sm:p-5 transition-all",
        hasError
          ? "border-error/60 shadow-[0_0_0_3px_rgba(229,72,77,0.08)]"
          : isComplete
            ? "border-success/35 shadow-sm"
            : "border-line shadow-sm hover:border-line-strong"
      )}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={cn(
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold tabular-nums",
              type === "starting"
                ? "bg-brand-tint text-brand-primary"
                : "bg-surface-subtle text-ink-secondary border border-line"
            )}
          >
            {index + 1}
          </span>
          <p className="font-display text-sm font-bold text-ink">
            {type === "starting"
              ? `Starting Player ${index + 1}`
              : `Substitute ${index + 1}`}
          </p>
          {isOptional && (
            <Badge variant="neutral" className="text-[11px] px-2 py-0">
              Optional
            </Badge>
          )}
          {isComplete && (
            <CheckCircle2
              className="h-4 w-4 text-success shrink-0"
              aria-label="Complete"
            />
          )}
          {hasError && (
            <Badge variant="error" className="text-[11px] px-2 py-0">
              <AlertCircle className="h-3 w-3" aria-hidden="true" />
              Check details
            </Badge>
          )}
        </div>

        {onClear && !isBlank && (
          <button
            type="button"
            onClick={onClear}
            aria-label={`Clear Substitute ${index + 1}`}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-ink-secondary transition-colors hover:bg-error-tint hover:text-error cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span lang="ml" className="font-ml">
              {ML_COPY.clearSubstitute}
            </span>
          </button>
        )}
      </div>

      {/* Uniform single-line label height (h-6) + items-start so every input sits on the exact same baseline */}
      <div className="grid grid-cols-1 items-start gap-x-3.5 gap-y-3.5 sm:grid-cols-12">
        {/* Player Name */}
        <div className="flex flex-col gap-1.5 sm:col-span-5">
          <Label
            htmlFor={`${idPrefix}-name`}
            className="flex h-6 items-center gap-1.5 text-xs leading-none whitespace-nowrap"
          >
            <User className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
            <span lang="ml" className="font-ml leading-none">
              {ML_COPY.playerName}
            </span>
            {reqMark && <span className="text-error">*</span>}
          </Label>
          <Input
            id={`${idPrefix}-name`}
            value={player.name}
            onChange={(e) => onChange({ name: e.target.value })}
            placeholder="Full name (as in Sampoorna)"
            aria-invalid={Boolean(errors?.name)}
            maxLength={120}
          />
          {errors?.name && (
            <p className="text-xs font-medium text-error">{errors.name}</p>
          )}
        </div>

        {/* Class */}
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label
            htmlFor={`${idPrefix}-class`}
            className="flex h-6 items-center gap-1 text-xs leading-none whitespace-nowrap"
          >
            <span lang="ml" className="font-ml leading-none">
              {ML_COPY.playerClass}
            </span>
            {reqMark && <span className="text-error">*</span>}
          </Label>
          <Select
            value={player.class || undefined}
            onValueChange={(val) => onChange({ class: val })}
          >
            <SelectTrigger
              id={`${idPrefix}-class`}
              aria-invalid={Boolean(errors?.class)}
              className={cn(errors?.class && "border-error")}
            >
              <SelectValue placeholder="Class" />
            </SelectTrigger>
            <SelectContent>
              {classes.map((cls) => (
                <SelectItem key={cls} value={String(cls)}>
                  Class {cls}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors?.class && (
            <p className="text-xs font-medium text-error">{errors.class}</p>
          )}
        </div>

        {/* Division */}
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label
            htmlFor={`${idPrefix}-div`}
            className="flex h-6 items-center gap-1 text-xs leading-none whitespace-nowrap"
          >
            <span lang="ml" className="font-ml leading-none">
              {ML_COPY.playerDivision}
            </span>
            {reqMark && <span className="text-error">*</span>}
          </Label>
          <Input
            id={`${idPrefix}-div`}
            value={player.division}
            onChange={(e) =>
              onChange({ division: e.target.value.toUpperCase() })
            }
            placeholder="e.g. A"
            aria-invalid={Boolean(errors?.division)}
            maxLength={20}
          />
          {errors?.division && (
            <p className="text-xs font-medium text-error">{errors.division}</p>
          )}
        </div>

        {/* Register Number */}
        <div className="flex flex-col gap-1.5 sm:col-span-3">
          <Label
            htmlFor={`${idPrefix}-regno`}
            className="flex h-6 items-center gap-1 text-xs leading-none whitespace-nowrap"
          >
            <span lang="ml" className="font-ml leading-none">
              {ML_COPY.registerNumber}
            </span>
            {reqMark && <span className="text-error">*</span>}
          </Label>
          <Input
            id={`${idPrefix}-regno`}
            value={player.register_number}
            onChange={(e) => onChange({ register_number: e.target.value })}
            placeholder="Adm / Sampoorna No."
            className="font-mono text-sm"
            aria-invalid={Boolean(errors?.register_number || isDuplicateRegNo)}
            maxLength={40}
          />
          {(errors?.register_number || isDuplicateRegNo) && (
            <p className="text-xs font-medium text-error">
              {errors?.register_number ||
                "Duplicate register number in this team."}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
