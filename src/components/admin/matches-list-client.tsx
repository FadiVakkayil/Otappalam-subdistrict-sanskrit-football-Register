"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Activity, ArrowRight, Download, GitBranch, Search } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CategoryBadge, MatchStatusBadge } from "@/components/brand/category-badge";
import { cn, getSchoolInitials } from "@/lib/utils";
import type { MatchStatus, TournamentCategory } from "@/lib/types/database";

export interface MatchListItem {
  id: string;
  category: TournamentCategory;
  round_label: string;
  match_number: number;
  status: MatchStatus;
  team_a_name: string | null;
  team_b_name: string | null;
  team_a_score: number;
  team_b_score: number;
  team_a_penalties: number | null;
  team_b_penalties: number | null;
  ready: boolean;
}

export function MatchesListClient({ matches }: { matches: MatchListItem[] }) {
  const [catFilter, setCatFilter] = useState<"ALL" | TournamentCategory>("ALL");
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "live" | "scheduled" | "completed"
  >("ALL");
  const [search, setSearch] = useState("");

  const liveCount = matches.filter((m) => m.status === "live" || m.status === "paused").length;
  const scheduledCount = matches.filter((m) => m.status === "scheduled").length;
  const completedCount = matches.filter((m) => m.status === "completed").length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return matches.filter((m) => {
      if (catFilter !== "ALL" && m.category !== catFilter) return false;
      if (statusFilter === "live" && m.status !== "live" && m.status !== "paused")
        return false;
      if (statusFilter === "scheduled" && m.status !== "scheduled") return false;
      if (statusFilter === "completed" && m.status !== "completed") return false;
      if (q) {
        const hay = `${m.team_a_name ?? ""} ${m.team_b_name ?? ""} ${m.round_label}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [matches, catFilter, statusFilter, search]);

  const hasUP = matches.some((m) => m.category === "UP");
  const hasHS = matches.some((m) => m.category === "HS");

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">
            Live Scorekeeping
          </h1>
          <p className="text-sm text-ink-secondary">
            Fast, touch-friendly match console. Tap any match to start play or record goals.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {hasUP && (
            <Button asChild variant="outline" size="sm">
              <a href="/api/admin/fixtures/pdf?category=UP">
                <Download className="h-4 w-4" aria-hidden="true" />
                UP PDF
              </a>
            </Button>
          )}
          {hasHS && (
            <Button asChild variant="outline" size="sm">
              <a href="/api/admin/fixtures/pdf?category=HS">
                <Download className="h-4 w-4" aria-hidden="true" />
                HS PDF
              </a>
            </Button>
          )}
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/fixtures">
              <GitBranch className="h-4 w-4" aria-hidden="true" />
              View Brackets
            </Link>
          </Button>
        </div>
      </div>

      {matches.length === 0 ? (
        <Card className="p-10 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-tint text-brand-primary">
            <Activity className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="font-display text-base font-bold text-ink">
            No matches generated yet
          </p>
          <p className="mt-1 text-sm text-ink-secondary">
            Generate your UP and HS knockout brackets to begin matchday scorekeeping.
          </p>
          <Button asChild className="mt-5">
            <Link href="/admin/fixtures">Open Fixture Generator</Link>
          </Button>
        </Card>
      ) : (
        <>
          {/* Filter Controls */}
          <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-3 shadow-sm lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <Tabs
                value={catFilter}
                onValueChange={(v) => setCatFilter(v as typeof catFilter)}
              >
                <TabsList className="h-9">
                  <TabsTrigger value="ALL" className="text-xs px-3">All</TabsTrigger>
                  <TabsTrigger value="UP" className="text-xs px-3">UP</TabsTrigger>
                  <TabsTrigger value="HS" className="text-xs px-3">HS</TabsTrigger>
                </TabsList>
              </Tabs>

              <div className="flex flex-wrap gap-1.5">
                {[
                  { key: "ALL", label: `All (${matches.length})` },
                  { key: "live", label: `Live (${liveCount})` },
                  { key: "scheduled", label: `Upcoming (${scheduledCount})` },
                  { key: "completed", label: `Done (${completedCount})` },
                ].map((pill) => (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => setStatusFilter(pill.key as typeof statusFilter)}
                    className={cn(
                      "rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer",
                      statusFilter === pill.key
                        ? "bg-brand-primary text-white"
                        : "bg-surface-subtle text-ink-secondary hover:bg-brand-tint hover:text-ink"
                    )}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative w-full lg:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Find team or round..."
                className="pl-9 h-9 text-sm"
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <Card className="p-8 text-center text-sm text-ink-secondary">
              No matches match those filters.
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {filtered.map((m) => {
                const teamA = m.team_a_name || "TBD";
                const teamB = m.team_b_name || "TBD";
                return (
                  <Link key={m.id} href={`/admin/matches/${m.id}`}>
                    <Card
                      className={cn(
                        "p-4 transition-all hover:border-brand-primary hover:shadow-[var(--shadow-card-hover)]",
                        m.status === "live" && "border-error/45 ring-2 ring-error/10"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2 pb-3 border-b border-line/70">
                        <div className="flex items-center gap-2">
                          <CategoryBadge category={m.category} />
                          <span className="text-xs font-bold text-ink-secondary">
                            {m.round_label}
                          </span>
                          <Badge variant="neutral" className="text-[10px] font-mono px-1.5 py-0">
                            M{m.match_number}
                          </Badge>
                        </div>
                        <MatchStatusBadge status={m.status} />
                      </div>

                      <CardContent className="p-0 pt-3.5">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-tint text-xs font-extrabold text-brand-primary">
                              {teamA === "TBD" ? "?" : getSchoolInitials(teamA)}
                            </span>
                            <span className="truncate text-sm font-bold text-ink">
                              {teamA}
                            </span>
                          </div>

                          <div className="shrink-0 rounded-xl border border-line bg-surface-subtle px-3 py-1 font-mono text-lg font-extrabold text-ink tabular-nums">
                            {m.team_a_score} – {m.team_b_score}
                          </div>

                          <div className="flex items-center justify-end gap-2.5 min-w-0 flex-1 text-right">
                            <span className="truncate text-sm font-bold text-ink">
                              {teamB}
                            </span>
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-tint text-xs font-extrabold text-brand-primary">
                              {teamB === "TBD" ? "?" : getSchoolInitials(teamB)}
                            </span>
                          </div>
                        </div>

                        <div className="mt-3 flex items-center justify-between text-xs">
                          <span className="text-ink-secondary">
                            {m.team_a_penalties !== null
                              ? `Pens: ${m.team_a_penalties}–${m.team_b_penalties}`
                              : m.ready
                                ? "Tap to manage scores & goals"
                                : "Awaiting previous round winner"}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5 text-brand-primary" aria-hidden="true" />
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
