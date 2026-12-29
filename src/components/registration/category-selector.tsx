"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  GraduationCap,
  Loader2,
  Shield,
} from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StepProgress } from "./step-progress";
import { useRegistrationWizard } from "./registration-wizard-context";
import { CATEGORY_LABELS } from "@/lib/constants/schools";
import { ML_COPY } from "@/lib/constants/malayalam";
import type { TournamentCategory } from "@/lib/types/database";

export function CategorySelector({
  initialCategory,
}: {
  initialCategory?: TournamentCategory;
}) {
  const router = useRouter();
  const { draft, setCategory } = useRegistrationWizard();
  const [selected, setSelected] = useState<TournamentCategory | null>(
    draft.category ?? initialCategory ?? null
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleContinue() {
    if (!selected) {
      setError("Please select a category to continue.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/register/select-category", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category: selected }),
      });
      if (!res.ok) {
        if (res.status === 401) {
          router.push("/register/access");
          return;
        }
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Unable to save category selection.");
        return;
      }

      setCategory(selected);
      router.push("/register/form");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const options: Array<{
    key: TournamentCategory;
    icon: typeof Shield;
    descMl: string;
    accent: string;
  }> = [
    {
      key: "UP",
      icon: Shield,
      descMl: ML_COPY.upDesc,
      accent: "from-[#2589E8] to-[#52A9F0]",
    },
    {
      key: "HS",
      icon: GraduationCap,
      descMl: ML_COPY.hsDesc,
      accent: "from-[#1A6FC4] to-[#2589E8]",
    },
  ];

  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <StepProgress currentStep={3} />

      <div className="mx-auto w-full max-w-3xl text-center">
        <h1 lang="ml" className="font-ml text-2xl font-bold text-ink sm:text-3xl">
          {ML_COPY.categoryTitle}
        </h1>
        <p lang="ml" className="font-ml mt-2 text-sm sm:text-base text-ink-secondary">
          {ML_COPY.categorySubtitle}
        </p>
      </div>

      {/* Important separate-registration notice */}
      <div
        role="note"
        className="mx-auto flex w-full max-w-3xl items-start gap-3 rounded-2xl border border-warning/35 bg-warning-tint/75 p-4 text-left shadow-sm"
      >
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-warning/15 text-[#9a5504]">
          <AlertCircle className="h-4.5 w-4.5" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-bold text-[#7c4303]">
            {ML_COPY.separateCategoryNoticeEn}
          </p>
          <p lang="ml" className="font-ml text-[13px] font-medium text-[#7c4303]/90 leading-relaxed">
            {ML_COPY.separateCategoryNoticeMl}
          </p>
        </div>
      </div>

      <div className="mx-auto grid w-full max-w-3xl grid-cols-1 items-stretch gap-4 sm:grid-cols-2 sm:gap-6">
        {options.map(({ key, icon: Icon, descMl, accent }) => {
          const info = CATEGORY_LABELS[key];
          const isSelected = selected === key;
          return (
            <motion.button
              key={key}
              type="button"
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.99 }}
              onClick={() => {
                setSelected(key);
                setError(null);
              }}
              aria-pressed={isSelected}
              className={cn(
                "group relative flex h-full flex-col items-start rounded-3xl border-2 bg-surface p-6 text-left transition-all cursor-pointer sm:p-7",
                isSelected
                  ? "border-brand-primary bg-gradient-to-b from-brand-tint/60 to-surface shadow-[0_14px_36px_-14px_rgba(37,137,232,0.45)] ring-4 ring-brand-primary/10"
                  : "border-line shadow-[var(--shadow-card)] hover:border-brand-secondary hover:shadow-[var(--shadow-card-hover)]"
              )}
            >
              {isSelected && (
                <CheckCircle2
                  className="absolute right-5 top-5 h-6 w-6 text-brand-primary"
                  aria-hidden="true"
                />
              )}

              <div
                className={cn(
                  "flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-md",
                  accent
                )}
              >
                <Icon className="h-7 w-7" aria-hidden="true" />
              </div>

              <div className="mt-5 flex items-center gap-2">
                <Badge variant={isSelected ? "solid" : "default"}>
                  {info.classes}
                </Badge>
              </div>

              <h2 className="mt-3 font-display text-lg font-extrabold tracking-tight text-ink uppercase">
                {info.en}
              </h2>
              <p
                lang="ml"
                className="font-ml mt-1 text-xl font-bold text-brand-primary"
              >
                {info.ml}
              </p>
              <p
                lang="ml"
                className="font-ml mt-3 text-sm text-ink-secondary leading-relaxed"
              >
                {descMl}
              </p>
            </motion.button>
          );
        })}
      </div>

      {error && (
        <p role="alert" className="text-center text-sm font-semibold text-error">
          {error}
        </p>
      )}

      <div className="mx-auto flex w-full max-w-3xl flex-col-reverse gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
        <Button asChild variant="outline" size="lg" className="w-full sm:w-auto">
          <Link href="/register/terms">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span lang="ml" className="font-ml">
              {ML_COPY.backBtn}
            </span>
          </Link>
        </Button>

        <Button
          type="button"
          size="lg"
          onClick={handleContinue}
          disabled={!selected || loading}
          className="w-full sm:w-auto min-w-[190px]"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Loading...
            </>
          ) : (
            <>
              <span lang="ml" className="font-ml">
                {ML_COPY.continueBtn}
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
