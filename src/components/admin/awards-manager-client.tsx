"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Crown,
  ExternalLink,
  Globe,
  Loader2,
  Medal,
  Shield,
  Target,
  Trophy,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  derivePodiumFromMatches,
} from "@/lib/tournament/knockout";
import { CATEGORY_LABELS } from "@/lib/constants/schools";
import type {
  AdminRole,
  AwardType,
  PublicMatchSummary,
  TournamentAward,
  TournamentCategory,
} from "@/lib/types/database";

export interface TeamWithPlayers {
  registrationId: string;
  schoolName: string;
  category: TournamentCategory;
  players: Array<{ id: string; name: string; class: number; division: string }>;
}

export interface ScorerRankItem {
  category: TournamentCategory;
  playerId: string;
  playerName: string;
  registrationId: string;
  schoolName: string;
  goals: number;
}

const AWARD_META: Array<{
  type: AwardType;
  title: string;
  subtitle: string;
  icon: typeof Target;
}> = [
  {
    type: "top_scorer",
    title: "Top Scorer",
    subtitle: "Calculated from recorded goals; resolve ties manually below.",
    icon: Target,
  },
  {
    type: "best_player",
    title: "Best Player",
    subtitle: "Select the tournament's most valuable outfield player.",
    icon: Award,
  },
  {
    type: "best_goalkeeper",
    title: "Best Goalkeeper",
    subtitle: "Select the tournament's standout goalkeeper.",
    icon: Shield,
  },
];

export function AwardsManagerClient({
  matches,
  teams,
  scorerRankings,
  initialAwards,
  initialPublished,
  adminRole,
}: {
  matches: Array<PublicMatchSummary & { category: TournamentCategory }>;
  teams: TeamWithPlayers[];
  scorerRankings: ScorerRankItem[];
  initialAwards: TournamentAward[];
  initialPublished: { UP: boolean; HS: boolean };
  adminRole: AdminRole;
}) {
  const router = useRouter();
  const canEdit = adminRole === "super_admin" || adminRole === "admin";

  const [category, setCategory] = useState<TournamentCategory>("UP");
  const [awards, setAwards] = useState<TournamentAward[]>(initialAwards);
  const [published, setPublished] = useState(initialPublished);
  const [savingAward, setSavingAward] = useState<AwardType | null>(null);
  const [publishing, setPublishing] = useState(false);

  // Per-award selection drafts
  const [drafts, setDrafts] = useState<
    Record<string, { registrationId: string; playerId: string }>
  >(() => {
    const init: Record<string, { registrationId: string; playerId: string }> = {};
    for (const a of initialAwards) {
      init[`${a.category}:${a.award_type}`] = {
        registrationId: a.registration_id,
        playerId: a.player_id,
      };
    }
    return init;
  });

  const catMatches = useMemo(
    () => matches.filter((m) => m.category === category),
    [matches, category]
  );
  const catTeams = useMemo(
    () => teams.filter((t) => t.category === category),
    [teams, category]
  );
  const catScorers = useMemo(
    () => scorerRankings.filter((s) => s.category === category),
    [scorerRankings, category]
  );

  const podium = useMemo(
    () => derivePodiumFromMatches(category, catMatches),
    [category, catMatches]
  );

  const maxGoals = catScorers[0]?.goals ?? 0;
  const tiedTopScorers =
    maxGoals > 0 ? catScorers.filter((s) => s.goals === maxGoals) : [];

  const catAwardsComplete = AWARD_META.every((m) =>
    awards.some((a) => a.category === category && a.award_type === m.type)
  );

  const isPublished = published[category];

  async function saveAward(awardType: AwardType, regId?: string, playerId?: string) {
    const key = `${category}:${awardType}`;
    const chosenReg = regId ?? drafts[key]?.registrationId;
    const chosenPlayer = playerId ?? drafts[key]?.playerId;
    if (!chosenReg || !chosenPlayer) {
      toast.error("Select both a school and a player.");
      return;
    }

    setSavingAward(awardType);
    try {
      const res = await fetch("/api/admin/awards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          award_type: awardType,
          registration_id: chosenReg,
          player_id: chosenPlayer,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Could not save award.");
        return;
      }

      setAwards((prev) => {
        const filtered = prev.filter(
          (a) => !(a.category === category && a.award_type === awardType)
        );
        return [...filtered, data.award as TournamentAward];
      });
      setDrafts((prev) => ({
        ...prev,
        [key]: { registrationId: chosenReg, playerId: chosenPlayer },
      }));
      toast.success("Award saved.");
      router.refresh();
    } catch {
      toast.error("Network error.");
    } finally {
      setSavingAward(null);
    }
  }

  async function togglePublish(nextPublish: boolean) {
    setPublishing(true);
    try {
      const res = await fetch("/api/admin/results/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, publish: nextPublish }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Cannot update publish status.");
        return;
      }
      setPublished((prev) => ({ ...prev, [category]: nextPublish }));
      toast.success(
        nextPublish
          ? `${CATEGORY_LABELS[category].en} results published!`
          : `${CATEGORY_LABELS[category].en} results unpublished.`
      );
      router.refresh();
    } catch {
      toast.error("Network error.");
    } finally {
      setPublishing(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">
            Tournament Results &amp; Awards
          </h1>
          <p className="text-sm text-ink-secondary">
            Podium positions are derived automatically from completed knockout matches.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Tabs
            value={category}
            onValueChange={(v) => setCategory(v as TournamentCategory)}
          >
            <TabsList>
              <TabsTrigger value="UP">Upper Primary</TabsTrigger>
              <TabsTrigger value="HS">High School</TabsTrigger>
            </TabsList>
          </Tabs>

          <Button asChild variant="outline" size="sm">
            <Link href="/results" target="_blank">
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              Preview Public Page
            </Link>
          </Button>
        </div>
      </div>

      {/* Readiness & Publish Bar */}
      <Card
        className={
          isPublished
            ? "border-success/40 bg-success-tint/35"
            : podium.isComplete && catAwardsComplete
              ? "border-brand-primary/40 bg-brand-tint/40"
              : "border-warning/35 bg-warning-tint/40"
        }
      >
        <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="flex items-start gap-3">
            {isPublished ? (
              <Globe className="mt-0.5 h-5 w-5 text-success shrink-0" />
            ) : podium.isComplete && catAwardsComplete ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 text-brand-primary shrink-0" />
            ) : (
              <AlertCircle className="mt-0.5 h-5 w-5 text-warning shrink-0" />
            )}
            <div>
              <p className="font-display text-sm font-bold text-ink">
                {isPublished
                  ? `${CATEGORY_LABELS[category].en} Results Are Live`
                  : podium.isComplete && catAwardsComplete
                    ? "Ready to Publish Official Results"
                    : "Results Not Yet Complete"}
              </p>
              <p className="text-xs text-ink-secondary mt-0.5">
                {!podium.isComplete
                  ? podium.issues.join(" ")
                  : !catAwardsComplete
                    ? "Assign all 3 individual awards (Top Scorer, Best Player, Best Goalkeeper) before publishing."
                    : "All standings and awards are verified and ready for the public podium."}
              </p>
            </div>
          </div>

          {canEdit && (
            <Button
              variant={isPublished ? "outline" : "success"}
              disabled={publishing || (!isPublished && (!podium.isComplete || !catAwardsComplete))}
              onClick={() => togglePublish(!isPublished)}
            >
              {publishing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Globe className="h-4 w-4" aria-hidden="true" />
              )}
              {isPublished ? "Unpublish Results" : "Publish Results"}
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Auto-Derived Elevated Podium */}
      <section className="grid grid-cols-1 items-end gap-4 md:grid-cols-3">
        {[
          {
            label: "Runner-Up",
            place: "2nd Place",
            entry: podium.runnerUp,
            icon: Trophy,
            order: "order-2 md:order-1",
            style: "border-line-strong bg-surface",
            iconTone: "bg-brand-tint text-brand-primary",
          },
          {
            label: "Tournament Champion",
            place: "1st Place",
            entry: podium.champion,
            icon: Crown,
            order: "order-1 md:order-2 md:pb-4",
            style: "border-2 border-brand-primary bg-gradient-to-b from-[#EAF5FF] to-white shadow-[0_18px_40px_-16px_rgba(37,137,232,0.45)]",
            iconTone: "bg-brand-primary text-white shadow-md",
          },
          {
            label: "Second Runner-Up",
            place: "3rd Place",
            entry: podium.secondRunnerUp,
            icon: Medal,
            order: "order-3",
            style: "border-line bg-surface",
            iconTone: "bg-warning-tint text-warning",
          },
        ].map((slot) => {
          const Icon = slot.icon;
          return (
            <Card key={slot.place} className={`${slot.style} ${slot.order}`}>
              <CardContent className="p-6 text-center flex flex-col items-center">
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl shadow-sm ${slot.iconTone}`}
                >
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </div>
                <Badge variant={slot.place === "1st Place" ? "solid" : "neutral"} className="mt-3 text-[11px]">
                  {slot.place}
                </Badge>
                <p className="mt-2 text-xs font-bold uppercase tracking-wider text-ink-secondary">
                  {slot.label}
                </p>
                <p className="mt-2 font-display text-lg font-extrabold text-ink">
                  {slot.entry?.schoolName || "Pending match results"}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </section>

      {/* Top Scorer Leaderboard from Actual Goals */}
      <Card>
        <CardHeader className="border-b border-line/70 flex-row flex-wrap items-center justify-between gap-2 space-y-0">
          <div>
            <CardTitle className="text-base">
              Top Scorer Leaderboard (Live Goal Tally)
            </CardTitle>
            <CardDescription>
              Automatically aggregated from recorded goals in {CATEGORY_LABELS[category].en}
            </CardDescription>
          </div>
          {tiedTopScorers.length > 1 && (
            <Badge variant="warning">
              Tie detected ({tiedTopScorers.length} players with {maxGoals} goals) — resolve manually
            </Badge>
          )}
        </CardHeader>
        <CardContent className="pt-4">
          {catScorers.length === 0 ? (
            <p className="text-sm text-ink-secondary py-4 text-center">
              No goals recorded in {CATEGORY_LABELS[category].en} yet.
            </p>
          ) : (
            <div className="space-y-2">
              {catScorers.slice(0, 8).map((s, idx) => (
                <div
                  key={s.playerId}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface-subtle/60 px-4 py-2.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-tint font-mono text-xs font-bold text-brand-primary">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-ink">
                        {s.playerName}
                      </p>
                      <p className="truncate text-xs text-ink-secondary">
                        {s.schoolName}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant={s.goals === maxGoals ? "solid" : "neutral"} className="font-mono">
                      {s.goals} goal{s.goals === 1 ? "" : "s"}
                    </Badge>
                    {canEdit && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={savingAward === "top_scorer"}
                        onClick={() =>
                          saveAward("top_scorer", s.registrationId, s.playerId)
                        }
                      >
                        Select
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Individual Award Assignment Cards */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {AWARD_META.map((meta) => {
          const Icon = meta.icon;
          const key = `${category}:${meta.type}`;
          const saved = awards.find(
            (a) => a.category === category && a.award_type === meta.type
          );
          const draft = drafts[key] ?? { registrationId: "", playerId: "" };
          const teamObj = catTeams.find(
            (t) => t.registrationId === draft.registrationId
          );

          return (
            <Card key={meta.type}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-tint text-brand-primary">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  {saved ? (
                    <Badge variant="success">Assigned</Badge>
                  ) : (
                    <Badge variant="warning">Pending</Badge>
                  )}
                </div>
                <CardTitle className="mt-2 text-base">{meta.title}</CardTitle>
                <CardDescription className="text-xs">
                  {meta.subtitle}
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">School</Label>
                  <Select
                    disabled={!canEdit}
                    value={draft.registrationId}
                    onValueChange={(v) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [key]: { registrationId: v, playerId: "" },
                      }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Choose school" />
                    </SelectTrigger>
                    <SelectContent>
                      {catTeams.map((t) => (
                        <SelectItem key={t.registrationId} value={t.registrationId}>
                          {t.schoolName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">Player</Label>
                  <Select
                    disabled={!canEdit || !teamObj}
                    value={draft.playerId}
                    onValueChange={(v) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [key]: { ...draft, playerId: v },
                      }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Choose player" />
                    </SelectTrigger>
                    <SelectContent>
                      {(teamObj?.players ?? []).map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name} (Class {p.class}-{p.division})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {canEdit && (
                  <Button
                    className="w-full"
                    size="sm"
                    disabled={
                      savingAward === meta.type ||
                      !draft.registrationId ||
                      !draft.playerId
                    }
                    onClick={() => saveAward(meta.type)}
                  >
                    {savingAward === meta.type ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      `Save ${meta.title}`
                    )}
                  </Button>
                )}
              </CardContent>
            </Card>
          );
        })}
      </section>
    </div>
  );
}
