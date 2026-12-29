"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, FileCheck2, Loader2 } from "lucide-react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StepProgress } from "./step-progress";
import {
  MALAYALAM_TERMS_RULES,
  MALAYALAM_TERMS_TITLE,
  ML_COPY,
} from "@/lib/constants/malayalam";

export function TermsForm() {
  const router = useRouter();
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleContinue() {
    if (!accepted) {
      setError(ML_COPY.termsRequired);
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/register/accept-terms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accepted: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 401) {
          router.push("/register/access");
          return;
        }
        setError(data.error || ML_COPY.termsRequired);
        return;
      }
      router.push("/register/category");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <StepProgress currentStep={2} />

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="mx-auto w-full max-w-2xl"
      >
        <Card lang="ml">
          <CardHeader className="border-b border-line/70 pb-5">
            <div className="flex items-start gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-tint text-brand-primary">
                <FileCheck2 className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <CardTitle className="font-ml text-xl sm:text-2xl leading-snug">
                  {MALAYALAM_TERMS_TITLE}
                </CardTitle>
                <p className="mt-1 text-sm text-ink-secondary">
                  Please read and accept all tournament rules before proceeding.
                </p>
              </div>
            </div>
          </CardHeader>

          <CardContent className="pt-6 space-y-6">
            <ol className="space-y-3.5">
              {MALAYALAM_TERMS_RULES.map((rule, index) => (
                <li
                  key={index}
                  className="flex items-start gap-3.5 rounded-2xl border border-line bg-surface-subtle/70 p-4"
                >
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-primary text-xs font-bold text-white tabular-nums">
                    {index + 1}
                  </span>
                  <p className="font-ml text-[15px] font-medium text-ink leading-[1.75]">
                    {rule}
                  </p>
                </li>
              ))}
            </ol>

            <label
              htmlFor="accept-terms-checkbox"
              className="flex cursor-pointer items-start gap-3.5 rounded-2xl border-2 border-line-strong bg-brand-tint/45 p-4 transition-colors hover:border-brand-primary/60 has-[[data-state=checked]]:border-brand-primary has-[[data-state=checked]]:bg-brand-tint"
            >
              <Checkbox
                id="accept-terms-checkbox"
                checked={accepted}
                onCheckedChange={(checked) => {
                  setAccepted(checked === true);
                  if (checked === true) setError(null);
                }}
                className="mt-1"
              />
              <span className="font-ml text-sm font-semibold text-ink leading-[1.7]">
                {ML_COPY.termsCheckbox}
              </span>
            </label>

            {error && (
              <p role="alert" className="font-ml text-sm font-semibold text-error">
                {error}
              </p>
            )}

            <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
              <Button asChild variant="outline" size="lg" className="w-full sm:w-auto">
                <Link href="/register/access">
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span className="font-ml">{ML_COPY.backBtn}</span>
                </Link>
              </Button>
              <Button
                type="button"
                size="lg"
                onClick={handleContinue}
                disabled={!accepted || loading}
                className="w-full sm:w-auto min-w-[180px]"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Processing...
                  </>
                ) : (
                  <>
                    <span className="font-ml">{ML_COPY.continueBtn}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
