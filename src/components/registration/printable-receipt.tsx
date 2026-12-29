"use client";

import Link from "next/link";
import { CheckCircle2, Home, Printer } from "lucide-react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { BrandLogo } from "@/components/brand/brand-logo";
import { CATEGORY_LABELS } from "@/lib/constants/schools";
import { ML_COPY } from "@/lib/constants/malayalam";
import { formatDateTime, formatPhoneDisplay } from "@/lib/utils";
import type { Player, TournamentCategory } from "@/lib/types/database";

export interface ReceiptData {
  tournamentName: string;
  tournamentYear: number;
  registrationNumber: string;
  schoolName: string;
  category: TournamentCategory;
  teacherName: string;
  teacherPhone: string;
  submittedAt: string;
  status: string;
  players: Pick<
    Player,
    "id" | "name" | "class" | "division" | "register_number" | "player_type"
  >[];
}

export function PrintableReceipt({ data }: { data: ReceiptData }) {
  const starters = data.players.filter((p) => p.player_type === "starting");
  const subs = data.players.filter((p) => p.player_type === "substitute");
  const cat = CATEGORY_LABELS[data.category];

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 pb-10">
      {/* Success header (hidden on print) */}
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.35 }}
        className="text-center no-print"
      >
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-success-tint text-success ring-8 ring-success/10">
          <CheckCircle2 className="h-9 w-9" aria-hidden="true" />
        </div>
        <h1 lang="ml" className="font-ml text-2xl font-bold text-ink sm:text-3xl">
          {ML_COPY.successTitle}
        </h1>
        <p lang="ml" className="font-ml mx-auto mt-2 max-w-xl text-sm text-ink-secondary">
          {ML_COPY.successSubtitle}
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <Button type="button" size="lg" onClick={() => window.print()}>
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span lang="ml" className="font-ml">
              {ML_COPY.printReceipt}
            </span>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link href="/">
              <Home className="h-4 w-4" aria-hidden="true" />
              Back to Home
            </Link>
          </Button>
        </div>
      </motion.div>

      {/* Printable Official Confirmation Sheet */}
      <Card className="overflow-hidden border-line-strong">
        <CardHeader className="border-b border-line bg-gradient-to-r from-[#EAF5FF] to-[#F7FBFF] p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <BrandLogo size="md" />
              <div>
                <p className="font-display text-lg font-extrabold text-ink">
                  {data.tournamentName}
                </p>
                <p className="text-xs font-semibold uppercase tracking-wider text-brand-primary">
                  Official Registration Confirmation · {data.tournamentYear}
                </p>
              </div>
            </div>
            <div className="rounded-xl border border-brand-soft bg-surface px-4 py-2 text-right">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                Registration ID
              </p>
              <p className="font-mono text-base font-extrabold text-brand-primary">
                {data.registrationNumber}
              </p>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-6 space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-line bg-surface-subtle/50 p-4">
              <p className="text-xs font-semibold text-ink-secondary uppercase tracking-wider">
                School Name
              </p>
              <p className="mt-1 font-display text-base font-bold text-ink">
                {data.schoolName}
              </p>
              <p lang="ml" className="font-ml mt-1 text-xs font-semibold text-brand-primary">
                {cat.en} ({cat.ml}) · {cat.classes}
              </p>
            </div>
            <div className="rounded-xl border border-line bg-surface-subtle/50 p-4 space-y-1">
              <p className="text-xs font-semibold text-ink-secondary uppercase tracking-wider">
                Escorting Teacher
              </p>
              <p className="font-semibold text-ink">{data.teacherName}</p>
              <p className="font-mono text-sm text-ink-secondary">
                {formatPhoneDisplay(data.teacherPhone)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary border-y border-line py-2.5">
            <span>Submitted: {formatDateTime(data.submittedAt)}</span>
            <span className="flex items-center gap-2">
              Total Players: <strong className="text-ink">{data.players.length}</strong>{" "}
              ({starters.length} Starting, {subs.length}{" "}
              {subs.length === 1 ? "Substitute" : "Substitutes"})
            </span>
            <Badge
              variant={
                data.status === "approved"
                  ? "success"
                  : data.status === "rejected"
                    ? "error"
                    : "warning"
              }
              className="whitespace-normal text-center"
            >
              {data.status === "approved"
                ? "Confirmed by Admin"
                : data.status === "rejected"
                  ? "Rejected by Admin"
                  : "Confirmation by Admin Pending"}
            </Badge>
          </div>

          {/* Starting 9 */}
          <div>
            <h2 className="mb-2 font-display text-sm font-bold uppercase tracking-wider text-ink">
              Starting 9 Players
            </h2>
            <table className="w-full text-sm border border-line rounded-xl overflow-hidden">
              <thead className="bg-surface-subtle border-b border-line">
                <tr>
                  <th className="px-3 py-2 text-left text-xs font-bold text-ink-secondary w-10">
                    #
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-bold text-ink-secondary">
                    Player Name
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-bold text-ink-secondary">
                    Class / Div
                  </th>
                  <th className="px-3 py-2 text-left text-xs font-bold text-ink-secondary">
                    Register No.
                  </th>
                </tr>
              </thead>
              <tbody>
                {starters.map((p, idx) => (
                  <tr key={p.id} className="border-b border-line/70 last:border-0">
                    <td className="px-3 py-2 font-mono font-bold text-brand-primary">
                      {idx + 1}
                    </td>
                    <td className="px-3 py-2 font-semibold text-ink">{p.name}</td>
                    <td className="px-3 py-2 text-ink-secondary">
                      {p.class} – {p.division}
                    </td>
                    <td className="px-3 py-2 font-mono text-xs text-ink">
                      {p.register_number}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Substitutes */}
          {subs.length > 0 && (
            <div className="print-break-avoid">
              <h2 className="mb-2 font-display text-sm font-bold uppercase tracking-wider text-ink">
                Substitute Players
              </h2>
              <table className="w-full text-sm border border-line rounded-xl overflow-hidden">
                <thead className="bg-surface-subtle border-b border-line">
                  <tr>
                    <th className="px-3 py-2 text-left text-xs font-bold text-ink-secondary w-10">
                      #
                    </th>
                    <th className="px-3 py-2 text-left text-xs font-bold text-ink-secondary">
                      Player Name
                    </th>
                    <th className="px-3 py-2 text-left text-xs font-bold text-ink-secondary">
                      Class / Div
                    </th>
                    <th className="px-3 py-2 text-left text-xs font-bold text-ink-secondary">
                      Register No.
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {subs.map((p, idx) => (
                    <tr key={p.id} className="border-b border-line/70 last:border-0">
                      <td className="px-3 py-2 font-mono font-semibold text-ink-secondary">
                        S{idx + 1}
                      </td>
                      <td className="px-3 py-2 font-semibold text-ink">{p.name}</td>
                      <td className="px-3 py-2 text-ink-secondary">
                        {p.class} – {p.division}
                      </td>
                      <td className="px-3 py-2 font-mono text-xs text-ink">
                        {p.register_number}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Print signature footer */}
          <div className="hidden print-only pt-8 mt-6 border-t border-dashed border-line-strong">
            <div className="grid grid-cols-2 gap-12 text-xs text-ink-secondary">
              <div className="pt-8 border-t border-ink/40">
                Signature of Escorting Teacher
              </div>
              <div className="pt-8 border-t border-ink/40 text-right">
                Signature of Headmaster / Principal with Seal
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
