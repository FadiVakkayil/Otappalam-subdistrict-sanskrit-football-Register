"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Clock,
  Download,
  GitBranch,
  Loader2,
  Lock,
  Save,
  Search,
  Shuffle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  KnockoutBracket,
  type BracketDisplayMatch,
} from "@/components/admin/knockout-bracket";
import {
  computeBracketMeta,
  generateKnockoutBracket,
  getRoundLabel,
  type GeneratedBracketMatch,
} from "@/lib/tournament/knockout";
import { CATEGORY_LABELS } from "@/lib/constants/schools";
import type {
  AdminRole,
  MatchWithTeams,
  RegistrationStatus,
  TournamentCategory,
} from "@/lib/types/database";

export interface EligibleTeamItem {
  registrationId: string;
  registrationNumber: string;
  schoolName: string;
  category: TournamentCategory;
  status: RegistrationStatus;
}

export function FixtureGeneratorClient({
  teams,
  savedMatches,
  adminRole,
}: {
  teams: EligibleTeamItem[];
  savedMatches: MatchWithTeams[];
  adminRole: AdminRole;
}) {
  const router = useRouter();
  const canGenerate = adminRole === "super_admin" || adminRole === "admin";

  const [category, setCategory] = useState<TournamentCategory>("UP");
  const [teamSearch, setTeamSearch] = useState("");
  const [includePending, setIncludePending] = useState(() => {
    const approvedUP = teams.filter(
      (t) => t.category === "UP" && t.status === "approved"
    ).length;
    return approvedUP < 2;
  });
  const [selectedIds, setSelectedIds] = useState<Record<TournamentCategory, string[]>>(() => {
    const approvedUP = teams
      .filter((t) => t.category === "UP" && t.status === "approved")
      .map((t) => t.registrationId);
    const approvedHS = teams
      .filter((t) => t.category === "HS" && t.status === "approved")
      .map((t) => t.registrationId);
    return {
      UP:
        approvedUP.length >= 2
          ? approvedUP
          : teams.filter((t) => t.category === "UP").map((t) => t.registrationId),
      HS:
        approvedHS.length >= 2
          ? approvedHS
          : teams.filter((t) => t.category === "HS").map((t) => t.registrationId),
    };
  });

  const [previewMatches, setPreviewMatches] = useState<
    GeneratedBracketMatch[] | null
  >(null);
  const [saving, setSaving] = useState(false);

  const allCategoryTeams = useMemo(
    () => teams.filter((t) => t.category === category),
    [teams, category]
  );
  const approvedCount = allCategoryTeams.filter((t) => t.status === "approved").length;
  const pendingCount = allCategoryTeams.filter((t) => t.status === "pending").length;

  const categoryTeams = useMemo(
    () =>
      allCategoryTeams.filter(
        (t) => t.status === "approved" || (includePending && t.status === "pending")
      ),
    [allCategoryTeams, includePending]
  );

  const visibleTeams = useMemo(() => {
    const q = teamSearch.trim().toLowerCase();
    if (!q) return categoryTeams;
    return categoryTeams.filter(
      (t) =>
        t.schoolName.toLowerCase().includes(q) ||
        t.registrationNumber.toLowerCase().includes(q)
    );
  }, [categoryTeams, teamSearch]);

  const currentSelected = selectedIds[category].filter((id) =>
    categoryTeams.some((t) => t.registrationId === id)
  );

  const bracketMeta = useMemo(
    () => computeBracketMeta(currentSelected.length),
    [currentSelected.length]
  );

  const roundLabels = useMemo(() => {
    if (bracketMeta.numRounds === 0) return [];
    const labels: string[] = [];
    for (let r = 1; r <= bracketMeta.numRounds; r++) {
      const size = bracketMeta.bracketSize / 2 ** (r - 1);
      labels.push(getRoundLabel(size, r === bracketMeta.numRounds ? "final" : "knockout"));
    }
    return labels;
  }, [bracketMeta]);

  const categorySavedMatches = useMemo(
    () => savedMatches.filter((m) => m.category === category),
    [savedMatches, category]
  );

  // Fixtures are permanently locked once saved — no manual editing or overwriting allowed.
  const hasSavedBracket = categorySavedMatches.length > 0;

  function toggleTeam(regId: string) {
    setSelectedIds((prev) => {
      const existing = prev[category];
      const next = existing.includes(regId)
        ? existing.filter((id) => id !== regId)
        : [...existing, regId];
      return { ...prev, [category]: next };
    });
    setPreviewMatches(null);
  }

  function handleSelectAll(checked: boolean) {
    setSelectedIds((prev) => ({
      ...prev,
      [category]: checked ? categoryTeams.map((t) => t.registrationId) : [],
    }));
    setPreviewMatches(null);
  }

  function handleGeneratePreview() {
    const participating = categoryTeams
      .filter((t) => currentSelected.includes(t.registrationId))
      .map((t) => ({
        registrationId: t.registrationId,
        schoolName: t.schoolName,
        registrationNumber: t.registrationNumber,
      }));

    if (participating.length < 2) {
      toast.error("Select at least 2 teams to generate knockout fixtures.");
      return;
    }

    const { matches } = generateKnockoutBracket(participating, { shuffle: true });
    setPreviewMatches(matches);
    toast.success("Automatic bracket preview ready. Confirm to lock and save.");
  }

  async function persistBracket() {
    if (!previewMatches) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/fixtures/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          replace_unstarted: false,
          matches: previewMatches.map((m) => ({
            client_key: m.client_key,
            round_number: m.round_number,
            round_label: m.round_label,
            match_number: m.match_number,
            bracket_position: m.bracket_position,
            match_stage: m.match_stage,
            team_a_registration_id: m.team_a_registration_id,
            team_b_registration_id: m.team_b_registration_id,
            is_bye: m.is_bye,
            winner_registration_id: m.winner_registration_id,
            next_match_client_key: m.next_match_client_key,
            next_match_slot: m.next_match_slot,
            loser_next_match_client_key: m.loser_next_match_client_key,
            loser_next_match_slot: m.loser_next_match_slot,
          })),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Could not save fixtures.");
        return;
      }
      toast.success("Knockout fixtures saved and locked!");
      setPreviewMatches(null);
      router.refresh();
    } catch {
      toast.error("Network error while saving bracket.");
    } finally {
      setSaving(false);
    }
  }

  const savedDisplay: BracketDisplayMatch[] = categorySavedMatches.map((m) => ({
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

  const previewDisplay: BracketDisplayMatch[] = (previewMatches ?? []).map((m) => ({
    key: m.client_key,
    round_number: m.round_number,
    round_label: m.round_label,
    match_number: m.match_number,
    bracket_position: m.bracket_position,
    match_stage: m.match_stage,
    status: m.is_bye ? "bye" : "scheduled",
    team_a_registration_id: m.team_a_registration_id,
    team_a_name: m.team_a_name,
    team_b_registration_id: m.team_b_registration_id,
    team_b_name: m.team_b_name,
    team_a_score: 0,
    team_b_score: 0,
    team_a_penalties: null,
    team_b_penalties: null,
    winner_registration_id: m.winner_registration_id,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">
            Fixtures &amp; Knockout Bracket
          </h1>
          <p className="mt-1 text-sm font-bold text-error">
            The fixture is completely generated and locked by Computer
          </p>
          <p className="mt-0.5 text-sm text-ink-secondary">
            {hasSavedBracket
              ? `View and download the finalized ${CATEGORY_LABELS[category].en} bracket.`
              : "1. Select teams → 2. Generate automatic draw → 3. Confirm & lock."}
          </p>
        </div>

        <Tabs
          value={category}
          onValueChange={(v) => {
            setCategory(v as TournamentCategory);
            setPreviewMatches(null);
            setTeamSearch("");
          }}
        >
          <TabsList>
            <TabsTrigger value="UP">
              UP ({teams.filter((t) => t.category === "UP").length})
            </TabsTrigger>
            <TabsTrigger value="HS">
              HS ({teams.filter((t) => t.category === "HS").length})
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Team Readiness Alert (only before fixtures are saved) */}
      {canGenerate && !hasSavedBracket && pendingCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning/30 bg-warning-tint/65 px-4 py-3 text-sm">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#9a5504]" />
            <p className="text-xs font-medium text-[#7c4303]">
              <strong>{CATEGORY_LABELS[category].en}:</strong> {approvedCount} approved ·{" "}
              <strong>{pendingCount} pending</strong>. You can approve them in Registrations or toggle &ldquo;Include pending teams&rdquo; below.
            </p>
          </div>
          <Button asChild variant="outline" size="sm" className="h-8 text-xs bg-surface">
            <Link href="/admin/registrations">
              Review Pending
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      )}

      {/* Generator only appears when NO bracket has been saved yet for this category */}
      {canGenerate && !hasSavedBracket && (
        <Card>
          <CardHeader className="border-b border-line/70 flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <GitBranch className="h-4 w-4 text-brand-primary" aria-hidden="true" />
                Step 1: Select {CATEGORY_LABELS[category].en} Teams
              </CardTitle>
              <CardDescription>
                Automatic power-of-2 bracket sizing ensures two BYEs never face each other. Once saved, fixtures are permanently locked.
              </CardDescription>
            </div>

            <div className="flex items-center gap-2.5 rounded-xl border border-line bg-surface-subtle px-3 py-2">
              <Switch
                id="include-pending"
                checked={includePending}
                onCheckedChange={(checked) => {
                  setIncludePending(checked);
                  if (checked) {
                    setSelectedIds((prev) => ({
                      ...prev,
                      [category]: allCategoryTeams.map((t) => t.registrationId),
                    }));
                  }
                  setPreviewMatches(null);
                }}
              />
              <Label htmlFor="include-pending" className="text-xs font-semibold cursor-pointer">
                Include pending ({pendingCount})
              </Label>
            </div>
          </CardHeader>

          <CardContent className="pt-5 space-y-5">
            {categoryTeams.length === 0 ? (
              <div className="rounded-xl border border-dashed border-line-strong p-8 text-center">
                <p className="text-sm font-semibold text-ink">
                  No teams available yet
                </p>
                <p className="mt-1 text-xs text-ink-secondary">
                  Toggle &ldquo;Include pending&rdquo; above or approve schools in Registrations.
                </p>
              </div>
            ) : (
              <>
                {/* Visual Round Pathway Calculation */}
                {currentSelected.length >= 2 && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-soft bg-brand-tint/45 px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-ink">
                      {roundLabels.map((lbl, i) => (
                        <span key={lbl} className="inline-flex items-center gap-1.5">
                          <span className="rounded-lg bg-surface px-2.5 py-1 border border-brand-soft text-brand-primary">
                            {lbl}
                          </span>
                          {i < roundLabels.length - 1 && (
                            <ArrowRight className="h-3 w-3 text-brand-secondary" />
                          )}
                        </span>
                      ))}
                      {bracketMeta.hasThirdPlacePlayoff && (
                        <Badge variant="success" className="ml-1 text-[10px]">
                          + 3rd Place Playoff
                        </Badge>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2 font-mono text-xs font-bold">
                      <Badge variant="solid">
                        {currentSelected.length} Teams → {bracketMeta.bracketSize}-Slot Bracket
                      </Badge>
                      {bracketMeta.numByes > 0 && (
                        <Badge variant="warning">
                          {bracketMeta.numByes} BYE{bracketMeta.numByes > 1 ? "s" : ""}
                        </Badge>
                      )}
                    </div>
                  </div>
                )}

                {/* Search + Select All */}
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                    <Input
                      value={teamSearch}
                      onChange={(e) => setTeamSearch(e.target.value)}
                      placeholder="Filter school list..."
                      className="pl-9 h-9 text-sm"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="select-all-teams"
                      checked={
                        categoryTeams.length > 0 &&
                        currentSelected.length === categoryTeams.length
                      }
                      onCheckedChange={(c) => handleSelectAll(c === true)}
                    />
                    <Label htmlFor="select-all-teams" className="text-xs font-semibold cursor-pointer">
                      Select all ({currentSelected.length}/{categoryTeams.length})
                    </Label>
                  </div>
                </div>

                {/* Team Checklist */}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 max-h-64 overflow-y-auto pr-1">
                  {visibleTeams.map((team) => {
                    const checked = currentSelected.includes(team.registrationId);
                    return (
                      <label
                        key={team.registrationId}
                        className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-surface px-3 py-2.5 transition-all hover:border-brand-secondary has-[[data-state=checked]]:border-brand-primary has-[[data-state=checked]]:bg-brand-tint/55"
                      >
                        <Checkbox
                          checked={checked}
                          onCheckedChange={() => toggleTeam(team.registrationId)}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-bold text-ink">
                            {team.schoolName}
                          </p>
                          <p className="text-[10.5px] text-ink-secondary font-mono">
                            {team.registrationNumber} · {team.status}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Button
                    type="button"
                    disabled={currentSelected.length < 2}
                    onClick={handleGeneratePreview}
                  >
                    <Shuffle className="h-4 w-4" aria-hidden="true" />
                    {previewMatches ? "Generate New Draw" : "Step 2: Generate Automatic Draw"}
                  </Button>
                  {previewMatches && (
                    <Button
                      type="button"
                      variant="success"
                      disabled={saving}
                      onClick={persistBracket}
                    >
                      {saving ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Saving...
                        </>
                      ) : (
                        <>
                          <Save className="h-4 w-4" aria-hidden="true" />
                          Step 3: Confirm &amp; Lock Fixtures
                        </>
                      )}
                    </Button>
                  )}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {hasSavedBracket && (
        <div className="flex items-start gap-3 rounded-2xl border border-brand-soft bg-brand-tint/60 p-4 text-sm text-ink">
          <Lock className="mt-0.5 h-5 w-5 shrink-0 text-brand-primary" aria-hidden="true" />
          <div>
            <p className="font-bold">Official Bracket Saved &amp; Locked</p>
            <p className="text-ink-secondary text-xs mt-0.5">
              {CATEGORY_LABELS[category].en} fixtures are finalized and cannot be edited or replaced manually. Click any match card below to open live scorekeeping, or download the printable fixture PDF.
            </p>
          </div>
        </div>
      )}

      {previewMatches && !hasSavedBracket && (
        <Card className="border-brand-primary/50 shadow-[var(--shadow-card-hover)]">
          <CardHeader className="border-b border-line/70 flex-row flex-wrap items-center justify-between gap-2 space-y-0">
            <div>
              <CardTitle className="text-base text-brand-primary">
                Automatic Draw Preview — Read-Only
              </CardTitle>
              <CardDescription className="mt-0.5">
                Both Semi-final winners advance to the Final; Semi-final losers play the separate 3rd Place Playoff.
              </CardDescription>
            </div>
            <Badge variant="warning">Unsaved Draft</Badge>
          </CardHeader>
          <CardContent className="pt-5">
            <KnockoutBracket matches={previewDisplay} mode="preview" />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="border-b border-line/70">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base">
                Official {CATEGORY_LABELS[category].en} Bracket
              </CardTitle>
              <CardDescription>
                {hasSavedBracket
                  ? "Click any match card to open live scorekeeping."
                  : "Generate and confirm fixtures above to display the live bracket here."}
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {category === "UP" && (
                <Badge variant="default" className="gap-1 py-1 px-2.5">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  Starts at 9:00 AM
                </Badge>
              )}
              {hasSavedBracket && (
                <Badge variant="success">
                  {categorySavedMatches.filter((m) => m.status === "completed").length} /{" "}
                  {categorySavedMatches.filter((m) => m.status !== "bye").length} Completed
                </Badge>
              )}
              {hasSavedBracket && (
                <Button asChild size="sm">
                  <a href={`/api/admin/fixtures/pdf?category=${category}`}>
                    <Download className="h-4 w-4" aria-hidden="true" />
                    Download {category} Fixture PDF
                  </a>
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-5">
          <KnockoutBracket matches={savedDisplay} mode="admin" />
        </CardContent>
      </Card>
    </div>
  );
}
