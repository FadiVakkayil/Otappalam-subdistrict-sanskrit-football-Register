"use client";

import { useState } from "react";
import { Award, Crown, Medal, Shield, Target, Trophy } from "lucide-react";
import { motion } from "framer-motion";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  KnockoutBracket,
  type BracketDisplayMatch,
} from "@/components/admin/knockout-bracket";
import { derivePodiumFromMatches } from "@/lib/tournament/knockout";
import { CATEGORY_LABELS } from "@/lib/constants/schools";
import type {
  AwardType,
  PublicTournamentSummary,
  TournamentCategory,
} from "@/lib/types/database";

const AWARD_LABELS: Record<AwardType, { title: string; icon: typeof Target }> = {
  top_scorer: { title: "Top Scorer", icon: Target },
  best_player: { title: "Best Player", icon: Award },
  best_goalkeeper: { title: "Best Goalkeeper", icon: Shield },
};

export function PublicResultsClient({
  upSummary,
  hsSummary,
}: {
  upSummary: PublicTournamentSummary;
  hsSummary: PublicTournamentSummary;
}) {
  const defaultTab: TournamentCategory = upSummary.published
    ? "UP"
    : hsSummary.published
      ? "HS"
      : "UP";

  const [category, setCategory] = useState<TournamentCategory>(defaultTab);
  const active = category === "UP" ? upSummary : hsSummary;

  const matches = active.matches ?? [];
  const awards = active.awards ?? [];
  const podium = derivePodiumFromMatches(category, matches);

  const bracketMatches: BracketDisplayMatch[] = matches.map((m) => ({
    key: m.id,
    id: m.id,
    round_number: m.round_number,
    round_label: m.round_label,
    match_number: m.match_number,
    bracket_position: m.bracket_position,
    match_stage: m.match_stage,
    status: m.status,
    team_a_registration_id: m.team_a_registration_id,
    team_a_name: m.team_a_name,
    team_b_registration_id: m.team_b_registration_id,
    team_b_name: m.team_b_name,
    team_a_score: m.team_a_score,
    team_b_score: m.team_b_score,
    team_a_penalties: m.team_a_penalties,
    team_b_penalties: m.team_b_penalties,
    winner_registration_id: m.winner_registration_id,
  }));

  return (
    <div className="space-y-10">
      <div className="flex flex-col items-center gap-4 text-center">
        <Tabs
          value={category}
          onValueChange={(v) => setCategory(v as TournamentCategory)}
        >
          <TabsList>
            <TabsTrigger value="UP">Upper Primary (UP)</TabsTrigger>
            <TabsTrigger value="HS">High School (HS)</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {!active.published ? (
        <Card className="mx-auto max-w-xl p-10 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-tint text-brand-primary">
            <Trophy className="h-7 w-7" aria-hidden="true" />
          </div>
          <h2 className="font-display text-xl font-bold text-ink">
            {CATEGORY_LABELS[category].en} results not published yet
          </h2>
          <p className="mt-2 text-sm text-ink-secondary leading-relaxed">
            Official podium standings, individual awards, and final knockout
            bracket will appear here once the organizers verify and publish the
            tournament results.
          </p>
        </Card>
      ) : (
        <motion.div
          key={category}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="space-y-10"
        >
          {/* Podium Showcase (2nd - 1st - 3rd on desktop) */}
          <section className="grid grid-cols-1 items-end gap-5 md:grid-cols-3">
            {/* Runner Up */}
            <Card className="order-2 md:order-1 border-line-strong bg-surface shadow-[var(--shadow-card)]">
              <CardContent className="p-6 text-center flex flex-col items-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-tint text-brand-primary">
                  <Trophy className="h-7 w-7" aria-hidden="true" />
                </div>
                <Badge variant="default" className="mt-3">
                  2nd Place · Runner-Up
                </Badge>
                <p className="mt-3 font-display text-xl font-extrabold text-ink">
                  {podium.runnerUp?.schoolName || "—"}
                </p>
              </CardContent>
            </Card>

            {/* Champion (Elevated center card) */}
            <Card className="order-1 md:order-2 border-2 border-brand-primary bg-gradient-to-b from-[#EAF5FF] via-white to-white shadow-[0_20px_50px_-18px_rgba(37,137,232,0.5)] md:pb-6">
              <CardContent className="p-7 text-center flex flex-col items-center">
                <div className="flex h-18 w-18 items-center justify-center rounded-3xl bg-gradient-to-br from-[#2589E8] to-[#52A9F0] text-white shadow-lg ring-8 ring-brand-primary/10">
                  <Crown className="h-9 w-9" aria-hidden="true" />
                </div>
                <Badge variant="solid" className="mt-4 px-3.5 py-1 text-xs">
                  1st Place · Tournament Champion
                </Badge>
                <p className="mt-4 font-display text-2xl font-extrabold text-ink leading-tight">
                  {podium.champion?.schoolName || "—"}
                </p>
                <p lang="ml" className="font-ml mt-1 text-sm font-semibold text-brand-primary">
                  {CATEGORY_LABELS[category].ml}
                </p>
              </CardContent>
            </Card>

            {/* Second Runner-Up */}
            <Card className="order-3 border-line bg-surface shadow-[var(--shadow-card)]">
              <CardContent className="p-6 text-center flex flex-col items-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-warning-tint text-warning">
                  <Medal className="h-7 w-7" aria-hidden="true" />
                </div>
                <Badge variant="warning" className="mt-3">
                  3rd Place · Second Runner-Up
                </Badge>
                <p className="mt-3 font-display text-xl font-extrabold text-ink">
                  {podium.secondRunnerUp?.schoolName || "—"}
                </p>
              </CardContent>
            </Card>
          </section>

          {/* Individual Awards */}
          {awards.length > 0 && (
            <section className="space-y-4">
              <div className="text-center">
                <h2 className="font-display text-xl font-extrabold text-ink">
                  Individual Honours
                </h2>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {(["top_scorer", "best_player", "best_goalkeeper"] as AwardType[]).map(
                  (type) => {
                    const entry = awards.find((a) => a.award_type === type);
                    if (!entry) return null;
                    const meta = AWARD_LABELS[type];
                    const Icon = meta.icon;
                    return (
                      <Card key={type} className="text-center p-6">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-tint text-brand-primary">
                          <Icon className="h-6 w-6" aria-hidden="true" />
                        </div>
                        <p className="mt-3 text-xs font-bold uppercase tracking-wider text-brand-primary">
                          {meta.title}
                        </p>
                        <p className="mt-1.5 font-display text-lg font-extrabold text-ink">
                          {entry.player_name}
                        </p>
                        <p className="mt-0.5 text-sm text-ink-secondary">
                          {entry.school_name}
                        </p>
                        {type === "top_scorer" && entry.goal_count > 0 && (
                          <Badge variant="success" className="mt-3 font-mono">
                            {entry.goal_count} Goal{entry.goal_count === 1 ? "" : "s"}
                          </Badge>
                        )}
                      </Card>
                    );
                  }
                )}
              </div>
            </section>
          )}

          {/* Complete Read-Only Bracket */}
          <Card>
            <CardHeader className="border-b border-line/70">
              <CardTitle className="text-base">
                {CATEGORY_LABELS[category].en} Knockout Bracket
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-5">
              <KnockoutBracket matches={bracketMatches} mode="public" />
            </CardContent>
          </Card>
        </motion.div>
      )}
    </div>
  );
}
