"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  Download,
  Loader2,
  Lock,
  RotateCcw,
  Save,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  KnockoutBracket,
  type BracketDisplayMatch,
} from "@/components/admin/knockout-bracket";
import { CATEGORY_LABELS } from "@/lib/constants/schools";
import { cn } from "@/lib/utils";
import type {
  MatchWithTeams,
  RegistrationStatus,
  TournamentCategory,
} from "@/lib/types/database";

interface EditorTeam {
  registrationId: string;
  registrationNumber: string;
  schoolName: string;
  category: TournamentCategory;
  status: RegistrationStatus;
}

interface SlotRef {
  matchId: string;
  slot: "a" | "b";
}

type R1DraftMap = Record<
  string,
  { team_a_registration_id: string | null; team_b_registration_id: string | null }
>;

function buildInitialDraft(matches: MatchWithTeams[], category: TournamentCategory): R1DraftMap {
  const draft: R1DraftMap = {};
  for (const m of matches) {
    if (m.category === category && m.round_number === 1) {
      draft[m.id] = {
        team_a_registration_id: m.team_a_registration_id,
        team_b_registration_id: m.team_b_registration_id,
      };
    }
  }
  return draft;
}

export function SakkeerEditorClient({
  teams,
  savedMatches,
}: {
  teams: EditorTeam[];
  savedMatches: MatchWithTeams[];
}) {
  const router = useRouter();
  const [category, setCategory] = useState<TournamentCategory>("UP");
  const [drafts, setDrafts] = useState<Record<TournamentCategory, R1DraftMap>>(() => ({
    UP: buildInitialDraft(savedMatches, "UP"),
    HS: buildInitialDraft(savedMatches, "HS"),
  }));
  const [selectedSlot, setSelectedSlot] = useState<SlotRef | null>(null);
  const [saving, setSaving] = useState(false);

  const categoryMatches = useMemo(
    () => savedMatches.filter((m) => m.category === category),
    [savedMatches, category]
  );
  const round1Matches = useMemo(
    () =>
      categoryMatches
        .filter((m) => m.round_number === 1)
        .sort((a, b) => a.bracket_position - b.bracket_position),
    [categoryMatches]
  );
  const categoryTeams = useMemo(
    () =>
      teams
        .filter((t) => t.category === category)
        .sort((a, b) => a.schoolName.localeCompare(b.schoolName)),
    [teams, category]
  );
  const teamNameById = useMemo(
    () => new Map(categoryTeams.map((t) => [t.registrationId, t.schoolName])),
    [categoryTeams]
  );

  const isLockedByStarted = categoryMatches.some(
    (m) => m.status === "live" || m.status === "paused" || m.status === "completed"
  );
  const draft = drafts[category];

  const isDirty = useMemo(() => {
    return round1Matches.some((m) => {
      const d = draft[m.id];
      if (!d) return false;
      return (
        d.team_a_registration_id !== m.team_a_registration_id ||
        d.team_b_registration_id !== m.team_b_registration_id
      );
    });
  }, [round1Matches, draft]);

  const invalidDoubleByeIds = useMemo(() => {
    const bad = new Set<string>();
    for (const m of round1Matches) {
      const d = draft[m.id];
      if (d && !d.team_a_registration_id && !d.team_b_registration_id) {
        bad.add(m.id);
      }
    }
    return bad;
  }, [round1Matches, draft]);

  function getSlotVal(matchId: string, slot: "a" | "b"): string | null {
    const row = draft[matchId];
    if (!row) return null;
    return slot === "a" ? row.team_a_registration_id : row.team_b_registration_id;
  }

  function swapSlots(src: SlotRef, dst: SlotRef) {
    if (src.matchId === dst.matchId && src.slot === dst.slot) return;
    setDrafts((prev) => {
      const cur = { ...prev[category] };
      const rowA = { ...cur[src.matchId] };
      const rowB = src.matchId === dst.matchId ? rowA : { ...cur[dst.matchId] };
      const valA =
        src.slot === "a" ? rowA.team_a_registration_id : rowA.team_b_registration_id;
      const valB =
        dst.slot === "a" ? rowB.team_a_registration_id : rowB.team_b_registration_id;

      if (src.slot === "a") rowA.team_a_registration_id = valB;
      else rowA.team_b_registration_id = valB;

      if (dst.slot === "a") rowB.team_a_registration_id = valA;
      else rowB.team_b_registration_id = valA;

      cur[src.matchId] = rowA;
      cur[dst.matchId] = rowB;
      return { ...prev, [category]: cur };
    });
  }

  function handleSlotClick(matchId: string, slot: "a" | "b") {
    if (isLockedByStarted) return;
    if (!selectedSlot) {
      setSelectedSlot({ matchId, slot });
      return;
    }
    if (selectedSlot.matchId === matchId && selectedSlot.slot === slot) {
      setSelectedSlot(null);
      return;
    }
    swapSlots(selectedSlot, { matchId, slot });
    setSelectedSlot(null);
    toast.success("Swapped slots — click Save Changes to apply.");
  }

  function handleSelectTeam(matchId: string, slot: "a" | "b", newValue: string) {
    const nextRegId = newValue === "__BYE__" ? null : newValue;
    const currentVal = getSlotVal(matchId, slot);
    if (currentVal === nextRegId) return;

    // If the selected school already sits in another Round 1 slot, cleanly swap them!
    if (nextRegId) {
      for (const m of round1Matches) {
        const d = draft[m.id];
        if (!d) continue;
        if (d.team_a_registration_id === nextRegId) {
          swapSlots({ matchId, slot }, { matchId: m.id, slot: "a" });
          setSelectedSlot(null);
          return;
        }
        if (d.team_b_registration_id === nextRegId) {
          swapSlots({ matchId, slot }, { matchId: m.id, slot: "b" });
          setSelectedSlot(null);
          return;
        }
      }
    }

    // Otherwise assign directly (e.g., setting a BYE slot or assigning an unassigned team)
    setDrafts((prev) => {
      const cur = { ...prev[category] };
      const row = { ...cur[matchId] };
      if (slot === "a") row.team_a_registration_id = nextRegId;
      else row.team_b_registration_id = nextRegId;
      cur[matchId] = row;
      return { ...prev, [category]: cur };
    });
    setSelectedSlot(null);
  }

  function handleReset() {
    setDrafts((prev) => ({
      ...prev,
      [category]: buildInitialDraft(savedMatches, category),
    }));
    setSelectedSlot(null);
  }

  async function handleSave() {
    if (invalidDoubleByeIds.size > 0) {
      toast.error("No Round 1 match can have two BYEs / empty slots.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        category,
        round1_matches: round1Matches.map((m) => ({
          id: m.id,
          team_a_registration_id: draft[m.id]?.team_a_registration_id ?? null,
          team_b_registration_id: draft[m.id]?.team_b_registration_id ?? null,
        })),
      };

      const res = await fetch("/api/admin/fixtures/sakkeer", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Could not save manual fixture changes.");
        return;
      }

      toast.success(
        `${CATEGORY_LABELS[category].en} fixtures updated in database & PDF!`
      );
      setSelectedSlot(null);
      router.refresh();
    } catch {
      toast.error("Network error while saving changes.");
    } finally {
      setSaving(false);
    }
  }

  // Live recomputed preview bracket reflecting Round 1 edits + auto-BYE propagation to Round 2
  const previewBracket: BracketDisplayMatch[] = useMemo(() => {
    const r2Override = new Map<
      string,
      { aId?: string | null; aName?: string | null; bId?: string | null; bName?: string | null }
    >();

    for (const m of round1Matches) {
      const d = draft[m.id];
      const aId = d?.team_a_registration_id ?? m.team_a_registration_id;
      const bId = d?.team_b_registration_id ?? m.team_b_registration_id;
      const isBye = Boolean(aId) !== Boolean(bId);
      const winId = isBye ? aId ?? bId : null;
      const winName = winId ? teamNameById.get(winId) ?? null : null;

      if (m.next_match_id && m.next_match_slot) {
        const cur = r2Override.get(m.next_match_id) ?? {};
        if (m.next_match_slot === "a") {
          cur.aId = isBye ? winId : null;
          cur.aName = isBye ? winName : null;
        } else {
          cur.bId = isBye ? winId : null;
          cur.bName = isBye ? winName : null;
        }
        r2Override.set(m.next_match_id, cur);
      }
    }

    return categoryMatches.map((m) => {
      if (m.round_number === 1) {
        const d = draft[m.id];
        const aId = d?.team_a_registration_id ?? null;
        const bId = d?.team_b_registration_id ?? null;
        const isBye = Boolean(aId) !== Boolean(bId);
        const winId = isBye ? aId ?? bId : null;
        return {
          key: m.id,
          id: m.id,
          round_number: m.round_number,
          round_label: m.round_label,
          match_number: m.match_number,
          bracket_position: m.bracket_position,
          match_stage: m.match_stage,
          status: isBye ? "bye" : "scheduled",
          team_a_registration_id: aId,
          team_a_name: aId ? teamNameById.get(aId) ?? null : null,
          team_b_registration_id: bId,
          team_b_name: bId ? teamNameById.get(bId) ?? null : null,
          team_a_score: 0,
          team_b_score: 0,
          team_a_penalties: null,
          team_b_penalties: null,
          winner_registration_id: winId,
        };
      }

      const ov = r2Override.get(m.id);
      const aId = ov && "aId" in ov ? ov.aId ?? null : m.team_a_registration_id;
      const bId = ov && "bId" in ov ? ov.bId ?? null : m.team_b_registration_id;
      const aName = ov && "aName" in ov ? ov.aName ?? null : m.team_a_name;
      const bName = ov && "bName" in ov ? ov.bName ?? null : m.team_b_name;

      return {
        key: m.id,
        id: m.id,
        round_number: m.round_number,
        round_label: m.round_label,
        match_number: m.match_number,
        bracket_position: m.bracket_position,
        match_stage: m.match_stage,
        status: m.status,
        team_a_registration_id: aId,
        team_a_name: aName,
        team_b_registration_id: bId,
        team_b_name: bName,
        team_a_score: m.team_a_score,
        team_b_score: m.team_b_score,
        team_a_penalties: m.team_a_penalties,
        team_b_penalties: m.team_b_penalties,
        winner_registration_id: m.winner_registration_id,
      };
    });
  }, [categoryMatches, round1Matches, draft, teamNameById]);

  const totalRound1Teams = useMemo(() => {
    let c = 0;
    for (const m of round1Matches) {
      const d = draft[m.id];
      if (d?.team_a_registration_id) c++;
      if (d?.team_b_registration_id) c++;
    }
    return c;
  }, [round1Matches, draft]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <Badge variant="warning" className="font-mono text-[10px]">
              Manual Editor · /sakkeer
            </Badge>
            {isDirty && <Badge variant="error">Unsaved Changes</Badge>}
          </div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">
            Manual Fixture Editor
          </h1>
          <p className="text-sm text-ink-secondary">
            Swap or reassign Round 1 slots directly. Saving updates the database, normal fixtures page, and downloadable PDFs immediately.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/fixtures">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Fixtures
            </Link>
          </Button>
          <Tabs
            value={category}
            onValueChange={(v) => {
              setCategory(v as TournamentCategory);
              setSelectedSlot(null);
            }}
          >
            <TabsList>
              <TabsTrigger value="UP">UP</TabsTrigger>
              <TabsTrigger value="HS">HS</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </div>

      {categoryMatches.length === 0 ? (
        <Card className="p-10 text-center">
          <p className="font-display text-base font-bold text-ink">
            No saved {CATEGORY_LABELS[category].en} fixtures yet
          </p>
          <p className="mt-1 text-sm text-ink-secondary">
            Generate the bracket first on the normal Fixtures page.
          </p>
        </Card>
      ) : (
        <>
          {isLockedByStarted && (
            <div className="flex items-start gap-3 rounded-2xl border border-error/30 bg-error-tint/70 p-4 text-sm text-[#8d1f23]">
              <Lock className="mt-0.5 h-5 w-5 shrink-0 text-error" aria-hidden="true" />
              <div>
                <p className="font-bold">Matches Already Started</p>
                <p className="text-xs mt-0.5">
                  Editing Round 1 pairings is blocked because one or more {CATEGORY_LABELS[category].en} matches are live, paused, or completed.
                </p>
              </div>
            </div>
          )}

          {invalidDoubleByeIds.size > 0 && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-error/35 bg-error-tint/70 px-4 py-3 text-xs font-semibold text-[#8d1f23]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                One or more Round 1 matches have two BYEs / empty slots. Assign at least one team to every Round 1 match before saving.
              </span>
            </div>
          )}

          <Card>
            <CardHeader className="border-b border-line/70 flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <ArrowLeftRight className="h-4 w-4 text-brand-primary" aria-hidden="true" />
                  Edit Round 1 Matchups ({CATEGORY_LABELS[category].en})
                </CardTitle>
                <CardDescription>
                  {selectedSlot
                    ? "Selected a slot — click any other slot (team or BYE) to swap."
                    : "Click two slots to swap them, or use the dropdowns (picking an existing team swaps automatically)."}
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="neutral" className="font-mono">
                  {totalRound1Teams} Teams Assigned
                </Badge>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!isDirty || saving}
                  onClick={handleReset}
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reset
                </Button>
                <Button
                  variant="success"
                  size="sm"
                  disabled={
                    !isDirty ||
                    saving ||
                    isLockedByStarted ||
                    invalidDoubleByeIds.size > 0
                  }
                  onClick={handleSave}
                >
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4" aria-hidden="true" />
                      Save Changes
                    </>
                  )}
                </Button>
              </div>
            </CardHeader>

            <CardContent className="pt-5">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {round1Matches.map((m) => {
                  const row = draft[m.id];
                  const aId = row?.team_a_registration_id ?? null;
                  const bId = row?.team_b_registration_id ?? null;
                  const isBye = Boolean(aId) !== Boolean(bId);
                  const isInvalid = invalidDoubleByeIds.has(m.id);

                  return (
                    <div
                      key={m.id}
                      className={cn(
                        "rounded-xl border p-3.5 space-y-2.5 bg-surface",
                        isInvalid
                          ? "border-error bg-error-tint/25"
                          : isBye
                            ? "border-warning/35 bg-warning-tint/20"
                            : "border-line"
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold uppercase tracking-wider text-ink-secondary">
                          R1 · Match {m.match_number}
                        </span>
                        {isInvalid ? (
                          <Badge variant="error" className="text-[10px]">Invalid: 2 BYEs</Badge>
                        ) : isBye ? (
                          <Badge variant="warning" className="text-[10px]">BYE → Advances to R2</Badge>
                        ) : (
                          <Badge variant="default" className="text-[10px]">Playing Match</Badge>
                        )}
                      </div>

                      {(["a", "b"] as const).map((slot) => {
                        const val = slot === "a" ? aId : bId;
                        const isSelected =
                          selectedSlot?.matchId === m.id && selectedSlot.slot === slot;
                        return (
                          <div key={slot} className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isLockedByStarted}
                              onClick={() => handleSlotClick(m.id, slot)}
                              title="Click to select for swapping"
                              className={cn(
                                "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border text-xs font-bold transition-all cursor-pointer disabled:opacity-50",
                                isSelected
                                  ? "border-brand-primary bg-brand-primary text-white shadow-sm"
                                  : "border-line bg-surface-subtle text-ink-secondary hover:border-brand-primary hover:text-brand-primary"
                              )}
                            >
                              {slot.toUpperCase()}
                            </button>
                            <select
                              disabled={isLockedByStarted}
                              value={val ?? "__BYE__"}
                              onChange={(e) => handleSelectTeam(m.id, slot, e.target.value)}
                              aria-label={`R1 Match ${m.match_number} slot ${slot.toUpperCase()}`}
                              className="h-9 flex-1 min-w-0 rounded-lg border border-line bg-surface px-2.5 text-sm font-medium text-ink focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20 disabled:opacity-60"
                            >
                              <option value="__BYE__">— BYE (Empty Slot) —</option>
                              {categoryTeams.map((t) => (
                                <option key={t.registrationId} value={t.registrationId}>
                                  {t.schoolName}
                                </option>
                              ))}
                            </select>
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="border-b border-line/70 flex-row flex-wrap items-center justify-between gap-2 space-y-0">
              <div>
                <CardTitle className="text-base">
                  Live Bracket Preview ({CATEGORY_LABELS[category].en})
                </CardTitle>
                <CardDescription>
                  Updates immediately as you swap Round 1 teams. Remember to click Save Changes above!
                </CardDescription>
              </div>
              {isDirty ? (
                <Button size="sm" variant="outline" disabled>
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Save to Download PDF
                </Button>
              ) : (
                <Button asChild size="sm" variant="outline">
                  <a href={`/api/admin/fixtures/pdf?category=${category}`}>
                    <Download className="h-4 w-4" aria-hidden="true" />
                    Download {category} PDF
                  </a>
                </Button>
              )}
            </CardHeader>
            <CardContent className="pt-5">
              <KnockoutBracket matches={previewBracket} mode="preview" />
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
