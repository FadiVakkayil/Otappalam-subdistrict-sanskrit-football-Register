"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Trophy, Medal } from "lucide-react";
import { cn, getSchoolInitials } from "@/lib/utils";
import { MatchStatusBadge } from "@/components/brand/category-badge";
import { Badge } from "@/components/ui/badge";
import type { MatchStatus, MatchStage } from "@/lib/types/database";

export interface BracketDisplayMatch {
  key: string;
  id?: string;
  round_number: number;
  round_label: string;
  match_number: number;
  bracket_position: number;
  match_stage: MatchStage;
  status: MatchStatus;
  team_a_registration_id: string | null;
  team_a_name: string | null;
  team_b_registration_id: string | null;
  team_b_name: string | null;
  team_a_score: number;
  team_b_score: number;
  team_a_penalties: number | null;
  team_b_penalties: number | null;
  winner_registration_id: string | null;
}

function getShortCode(match: BracketDisplayMatch, maxRound: number): string {
  if (match.match_stage === "final") return "FINAL";
  if (match.match_stage === "third_place") return "3RD";
  const remaining = maxRound - match.round_number;
  if (remaining === 1) return `SF-${match.match_number}`;
  if (remaining === 2) return `QF-${match.match_number}`;
  return `R${match.round_number}-M${match.match_number}`;
}

export function KnockoutBracket({
  matches,
  mode = "public",
}: {
  matches: BracketDisplayMatch[];
  mode?: "public" | "admin" | "preview";
}) {
  const { rounds, thirdPlaceMatch, maxRound } = useMemo(() => {
    const map = new Map<
      number,
      { roundNumber: number; label: string; matches: BracketDisplayMatch[] }
    >();
    let thirdPlace: BracketDisplayMatch | null = null;

    for (const m of matches) {
      if (m.match_stage === "third_place") {
        thirdPlace = m;
        continue;
      }
      const existing = map.get(m.round_number);
      if (existing) {
        existing.matches.push(m);
      } else {
        map.set(m.round_number, {
          roundNumber: m.round_number,
          label: m.round_label,
          matches: [m],
        });
      }
    }

    const sortedRounds = Array.from(map.values())
      .sort((a, b) => a.roundNumber - b.roundNumber)
      .map((r) => ({
        ...r,
        matches: r.matches.sort((a, b) => a.bracket_position - b.bracket_position),
      }));

    const highest = sortedRounds[sortedRounds.length - 1]?.roundNumber ?? 1;

    return {
      rounds: sortedRounds,
      thirdPlaceMatch: thirdPlace,
      maxRound: highest,
    };
  }, [matches]);

  const [mobileRound, setMobileRound] = useState<number>(
    rounds[0]?.roundNumber ?? 1
  );

  if (matches.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line-strong bg-surface-subtle/50 p-10 text-center">
        <p className="font-display text-base font-bold text-ink">
          No fixtures generated yet
        </p>
        <p className="mt-1 text-sm text-ink-secondary">
          Once knockout fixtures are saved, the visual bracket appears here.
        </p>
      </div>
    );
  }

  function resolvePlaceholder(match: BracketDisplayMatch, side: "a" | "b"): string {
    if (match.status === "bye") return "BYE";
    if (match.match_stage === "third_place") {
      return side === "a" ? "Loser of SF-1" : "Loser of SF-2";
    }
    if (match.round_number > 1) {
      const prevRound = rounds.find((r) => r.roundNumber === match.round_number - 1);
      const feeder = prevRound?.matches[(match.match_number - 1) * 2 + (side === "a" ? 0 : 1)];
      if (feeder) {
        return `Winner of ${getShortCode(feeder, maxRound)}`;
      }
    }
    return "TBD";
  }

  function renderTeamRow(match: BracketDisplayMatch, side: "a" | "b") {
    const regId =
      side === "a" ? match.team_a_registration_id : match.team_b_registration_id;
    const name = side === "a" ? match.team_a_name : match.team_b_name;
    const score = side === "a" ? match.team_a_score : match.team_b_score;
    const pens = side === "a" ? match.team_a_penalties : match.team_b_penalties;
    const isWinner = Boolean(regId && match.winner_registration_id === regId);

    return (
      <div
        className={cn(
          "flex items-center justify-between gap-2 px-3 py-2.5 text-sm transition-colors",
          isWinner && "bg-success-tint/65 font-bold text-ink",
          !isWinner && regId && "text-ink",
          !regId && "text-ink-muted italic"
        )}
      >
        <div className="flex items-center gap-2 min-w-0">
          {regId && name ? (
            <span
              className={cn(
                "flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[10px] font-extrabold",
                isWinner
                  ? "bg-success text-white"
                  : "bg-brand-tint text-brand-primary"
              )}
            >
              {getSchoolInitials(name)}
            </span>
          ) : (
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-surface-subtle text-[10px] font-semibold text-ink-muted">
              —
            </span>
          )}
          <span className="truncate text-[13px]">
            {name || resolvePlaceholder(match, side)}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {mode !== "preview" && match.status !== "bye" && regId && (
            <span className="flex items-baseline gap-1 font-mono text-sm font-bold tabular-nums">
              {score}
              {pens !== null && (
                <span className="text-[10px] font-semibold text-ink-secondary">
                  ({pens})
                </span>
              )}
            </span>
          )}
          {match.status === "bye" && isWinner && (
            <Badge variant="neutral" className="text-[10px] px-1.5 py-0">
              ADV
            </Badge>
          )}
        </div>
      </div>
    );
  }

  function renderMatchCard(match: BracketDisplayMatch) {
    const isFinal = match.match_stage === "final";
    const isThird = match.match_stage === "third_place";
    const code = getShortCode(match, maxRound);

    const cardContent = (
      <div
        className={cn(
          "overflow-hidden rounded-xl border bg-surface shadow-sm transition-all",
          isFinal
            ? "border-brand-primary/60 shadow-[0_8px_24px_-12px_rgba(37,137,232,0.5)]"
            : isThird
              ? "border-warning/45 shadow-[0_6px_18px_-12px_rgba(217,119,6,0.35)]"
              : "border-line",
          mode === "admin" &&
            match.status !== "bye" &&
            match.id &&
            "hover:border-brand-primary hover:shadow-[var(--shadow-card-hover)]"
        )}
      >
        <div
          className={cn(
            "flex items-center justify-between gap-2 border-b px-3 py-1.5",
            isFinal
              ? "border-brand-soft bg-brand-tint/70"
              : isThird
                ? "border-warning/25 bg-warning-tint/60"
                : "border-line/70 bg-surface-subtle/70"
          )}
        >
          <span
            className={cn(
              "flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider",
              isFinal
                ? "text-brand-primary"
                : isThird
                  ? "text-[#9a5504]"
                  : "text-ink-secondary"
            )}
          >
            {isFinal && (
              <Trophy className="h-3 w-3 text-brand-primary" aria-hidden="true" />
            )}
            {isThird && (
              <Medal className="h-3 w-3 text-warning" aria-hidden="true" />
            )}
            {isFinal
              ? "Final Match"
              : isThird
                ? "3rd Place Playoff"
                : code}
          </span>
          {mode !== "preview" && <MatchStatusBadge status={match.status} />}
          {mode === "preview" && match.status === "bye" && (
            <Badge variant="neutral" className="text-[10px] px-1.5 py-0">
              BYE
            </Badge>
          )}
        </div>

        <div className="divide-y divide-line/60">
          {renderTeamRow(match, "a")}
          {renderTeamRow(match, "b")}
        </div>
      </div>
    );

    if (mode === "admin" && match.id && match.status !== "bye") {
      return (
        <Link
          href={`/admin/matches/${match.id}`}
          className="block w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary rounded-xl"
        >
          {cardContent}
        </Link>
      );
    }

    return cardContent;
  }

  const activeMobileRoundObj =
    rounds.find((r) => r.roundNumber === mobileRound) ?? rounds[0];

  return (
    <div className="space-y-6">
      {/* Mobile Round Tabs View (< md) */}
      <div className="md:hidden space-y-4">
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {rounds.map((r) => (
            <button
              key={r.roundNumber}
              type="button"
              onClick={() => setMobileRound(r.roundNumber)}
              className={cn(
                "shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition-all cursor-pointer",
                activeMobileRoundObj?.roundNumber === r.roundNumber
                  ? "bg-brand-primary text-white shadow-sm"
                  : "border border-line bg-surface text-ink-secondary"
              )}
            >
              {r.label}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          {activeMobileRoundObj?.matches.map((m) => (
            <div key={m.key}>{renderMatchCard(m)}</div>
          ))}
        </div>
      </div>

      {/* Desktop Visual Bracket Tree (md+) with exact orthogonal elbow connectors */}
      <div className="hidden md:block overflow-x-auto pb-2">
        <div className="inline-flex min-w-full flex-col">
          {/* Round Header Row */}
          <div className="flex gap-8 px-1 mb-3">
            {rounds.map((round, roundIdx) => {
              const isLastRound = roundIdx === rounds.length - 1;
              return (
                <div
                  key={round.roundNumber}
                  className={cn(
                    "w-64 shrink-0 rounded-xl border px-3 py-2 text-center",
                    isLastRound
                      ? "border-brand-primary/40 bg-brand-tint/70"
                      : "border-line bg-surface-subtle"
                  )}
                >
                  <p
                    className={cn(
                      "font-display text-xs font-extrabold uppercase tracking-wider",
                      isLastRound ? "text-brand-primary" : "text-ink"
                    )}
                  >
                    {round.label}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Bracket Columns — every slot is flex-1 so children center mathematically between parent pairs */}
          <div className="flex items-stretch gap-8 px-1 py-2">
            {rounds.map((round, roundIdx) => {
              const isLastRound = roundIdx === rounds.length - 1;
              return (
                <div
                  key={round.roundNumber}
                  className="flex w-64 shrink-0 flex-col"
                >
                  {round.matches.map((match, idx) => {
                    const isTopOfPair = idx % 2 === 0;
                    const hasPair = round.matches.length >= 2;
                    return (
                      <div
                        key={match.key}
                        className="relative flex flex-1 items-center py-2"
                      >
                        {/* Left horizontal incoming line from previous round midpoint */}
                        {roundIdx > 0 && (
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute -left-4 top-1/2 h-px w-4 bg-line-strong"
                          />
                        )}

                        <div className="w-full">{renderMatchCard(match)}</div>

                        {/* Right horizontal outgoing line to gutter midpoint */}
                        {!isLastRound && (
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute -right-4 top-1/2 h-px w-4 bg-line-strong"
                          />
                        )}

                        {/* Vertical connector joining top+bottom matches into next round's parent */}
                        {!isLastRound && hasPair && (
                          <div
                            aria-hidden="true"
                            className={cn(
                              "pointer-events-none absolute -right-4 w-px bg-line-strong",
                              isTopOfPair
                                ? "top-1/2 bottom-0"
                                : "top-0 h-1/2"
                            )}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Clearly Separated 3rd Place Playoff Section BELOW the main bracket */}
      {thirdPlaceMatch && (
        <div className="rounded-2xl border border-dashed border-warning/45 bg-warning-tint/30 p-4 sm:p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1 max-w-md">
              <div className="flex items-center gap-2">
                <Medal className="h-4.5 w-4.5 text-warning" aria-hidden="true" />
                <p className="font-display text-sm font-extrabold text-ink">
                  Third Place Playoff (Separate Match)
                </p>
              </div>
              <p className="text-xs text-ink-secondary leading-relaxed">
                Both <strong>Semi-final winners</strong> advance to the{" "}
                <strong>Final</strong> above. Both <strong>Semi-final losers</strong>{" "}
                (SF-1 loser vs SF-2 loser) play this match for 3rd place.
              </p>
            </div>
            <div className="w-full sm:w-72 shrink-0">
              {renderMatchCard(thirdPlaceMatch)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
