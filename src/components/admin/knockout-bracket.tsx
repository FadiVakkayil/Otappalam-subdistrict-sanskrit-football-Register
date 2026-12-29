"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeftRight, Trophy, Medal } from "lucide-react";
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

export function KnockoutBracket({
  matches,
  mode = "public",
  selectedSwapTeamId,
  onSelectSwapTeam,
}: {
  matches: BracketDisplayMatch[];
  mode?: "public" | "admin" | "preview";
  selectedSwapTeamId?: string | null;
  onSelectSwapTeam?: (registrationId: string) => void;
}) {
  const { rounds, thirdPlaceMatch } = useMemo(() => {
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

    return { rounds: sortedRounds, thirdPlaceMatch: thirdPlace };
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

  function renderTeamRow(
    match: BracketDisplayMatch,
    side: "a" | "b"
  ) {
    const regId =
      side === "a" ? match.team_a_registration_id : match.team_b_registration_id;
    const name = side === "a" ? match.team_a_name : match.team_b_name;
    const score = side === "a" ? match.team_a_score : match.team_b_score;
    const pens = side === "a" ? match.team_a_penalties : match.team_b_penalties;
    const isWinner = Boolean(regId && match.winner_registration_id === regId);
    const isByeSlot = match.status === "bye" && !regId;
    const isSwapSelected = Boolean(
      mode === "preview" &&
        match.round_number === 1 &&
        regId &&
        selectedSwapTeamId === regId
    );
    const canSwap =
      mode === "preview" &&
      match.round_number === 1 &&
      Boolean(regId) &&
      Boolean(onSelectSwapTeam);

    const rowClasses = cn(
      "flex items-center justify-between gap-2 px-3 py-2.5 text-sm transition-colors",
      isWinner && "bg-success-tint/65 font-bold text-ink",
      !isWinner && regId && "text-ink",
      !regId && "text-ink-muted italic",
      isSwapSelected && "bg-brand-tint ring-2 ring-inset ring-brand-primary",
      canSwap && "hover:bg-brand-tint/60 cursor-pointer"
    );

    const inner = (
      <>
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
            {name || (isByeSlot ? "BYE" : "TBD")}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {canSwap && (
            <ArrowLeftRight
              className={cn(
                "h-3.5 w-3.5",
                isSwapSelected ? "text-brand-primary" : "text-ink-muted/60"
              )}
              aria-hidden="true"
            />
          )}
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
      </>
    );

    if (canSwap && regId) {
      return (
        <button
          type="button"
          onClick={() => onSelectSwapTeam?.(regId)}
          className={cn(rowClasses, "w-full text-left")}
          title="Click to swap team position in Round 1"
        >
          {inner}
        </button>
      );
    }

    return <div className={rowClasses}>{inner}</div>;
  }

  function renderMatchCard(match: BracketDisplayMatch) {
    const isFinal = match.match_stage === "final";
    const isThird = match.match_stage === "third_place";

    const cardContent = (
      <div
        className={cn(
          "overflow-hidden rounded-xl border bg-surface shadow-sm transition-all",
          isFinal
            ? "border-brand-primary/50 shadow-[0_8px_24px_-12px_rgba(37,137,232,0.45)]"
            : isThird
              ? "border-warning/35"
              : "border-line",
          mode === "admin" &&
            match.status !== "bye" &&
            match.id &&
            "hover:border-brand-primary hover:shadow-[var(--shadow-card-hover)]"
        )}
      >
        <div className="flex items-center justify-between gap-2 border-b border-line/70 bg-surface-subtle/70 px-3 py-1.5">
          <span className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
            {isFinal && (
              <Trophy className="h-3 w-3 text-brand-primary" aria-hidden="true" />
            )}
            {isThird && (
              <Medal className="h-3 w-3 text-warning" aria-hidden="true" />
            )}
            {isFinal
              ? "Final"
              : isThird
                ? "3rd Place"
                : `R${match.round_number} · M${match.match_number}`}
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
        <Link href={`/admin/matches/${match.id}`} className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary rounded-xl">
          {cardContent}
        </Link>
      );
    }

    return cardContent;
  }

  const activeMobileRoundObj =
    rounds.find((r) => r.roundNumber === mobileRound) ?? rounds[0];

  return (
    <div className="space-y-4">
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
                mobileRound === r.roundNumber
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
          {thirdPlaceMatch &&
            activeMobileRoundObj?.roundNumber === thirdPlaceMatch.round_number && (
              <div className="pt-2">{renderMatchCard(thirdPlaceMatch)}</div>
            )}
        </div>
      </div>

      {/* Desktop Visual Bracket Tree (md+) */}
      <div className="hidden md:block overflow-x-auto pb-4">
        <div className="inline-flex min-w-full items-stretch gap-8 px-1 py-2">
          {rounds.map((round, roundIdx) => {
            const isLastRound = roundIdx === rounds.length - 1;
            return (
              <div
                key={round.roundNumber}
                className="flex w-64 shrink-0 flex-col"
              >
                <div className="mb-3 rounded-xl border border-line bg-surface-subtle px-3 py-2 text-center">
                  <p className="font-display text-xs font-extrabold uppercase tracking-wider text-ink">
                    {round.label}
                  </p>
                </div>

                <div className="flex flex-1 flex-col justify-around gap-4 relative">
                  {round.matches.map((match) => (
                    <div key={match.key} className="relative flex flex-col justify-center">
                      {renderMatchCard(match)}
                      {/* Right connector line to next round */}
                      {!isLastRound && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute -right-4 top-1/2 h-px w-4 bg-line-strong"
                        />
                      )}
                      {/* Left incoming connector line */}
                      {roundIdx > 0 && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute -left-4 top-1/2 h-px w-4 bg-line-strong"
                        />
                      )}
                    </div>
                  ))}

                  {isLastRound && thirdPlaceMatch && (
                    <div className="mt-8 pt-6 border-t border-dashed border-line-strong">
                      {renderMatchCard(thirdPlaceMatch)}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
