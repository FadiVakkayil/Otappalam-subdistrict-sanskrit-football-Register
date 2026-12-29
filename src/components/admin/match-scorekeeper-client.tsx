"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Edit3,
  Loader2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Trophy,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { CategoryBadge, MatchStatusBadge } from "@/components/brand/category-badge";
import { PitchWatermark } from "@/components/brand/pitch-watermark";
import { getSchoolInitials } from "@/lib/utils";
import type {
  MatchGoalRecord,
  MatchWithTeams,
  Player,
} from "@/lib/types/database";

export function MatchScorekeeperClient({
  initialMatch,
  initialGoals,
  teamAPlayers,
  teamBPlayers,
}: {
  initialMatch: MatchWithTeams;
  initialGoals: MatchGoalRecord[];
  teamAPlayers: Player[];
  teamBPlayers: Player[];
}) {
  const router = useRouter();
  const [match, setMatch] = useState(initialMatch);
  const [goals, setGoals] = useState(initialGoals);
  const [busy, setBusy] = useState(false);

  // Record Goal Form
  const [goalTeamId, setGoalTeamId] = useState<string>(
    match.team_a_registration_id || ""
  );
  const [goalPlayerId, setGoalPlayerId] = useState<string>("");
  const [goalMinute, setGoalMinute] = useState<string>("1");

  // Edit Goal Dialog
  const [editingGoal, setEditingGoal] = useState<MatchGoalRecord | null>(null);
  const [editTeamId, setEditTeamId] = useState("");
  const [editPlayerId, setEditPlayerId] = useState("");
  const [editMinute, setEditMinute] = useState("");

  // Delete Goal Confirm
  const [deleteGoalTarget, setDeleteGoalTarget] =
    useState<MatchGoalRecord | null>(null);

  // Manual Score Override Dialog
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [overrideA, setOverrideA] = useState(String(match.team_a_score));
  const [overrideB, setOverrideB] = useState(String(match.team_b_score));
  const [overrideReason, setOverrideReason] = useState("");

  // Complete Match / Penalty Shootout Dialog
  const [completeOpen, setCompleteOpen] = useState(false);
  const [penA, setPenA] = useState("0");
  const [penB, setPenB] = useState("0");

  const activeSquad =
    goalTeamId === match.team_a_registration_id ? teamAPlayers : teamBPlayers;
  const editSquad =
    editTeamId === match.team_a_registration_id ? teamAPlayers : teamBPlayers;

  const isCompleted = match.status === "completed";
  const isReady = Boolean(
    match.team_a_registration_id && match.team_b_registration_id
  );
  const isDraw = match.team_a_score === match.team_b_score;

  async function refreshFromServer() {
    router.refresh();
  }

  async function handleControl(action: "start" | "pause" | "resume") {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/matches/${match.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Could not update match status.");
        return;
      }
      setMatch((prev) => ({ ...prev, ...data.match }));
      toast.success(
        action === "start"
          ? "Match started — live!"
          : action === "pause"
            ? "Match paused."
            : "Match resumed."
      );
      await refreshFromServer();
    } catch {
      toast.error("Network error.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRecordGoal(e: React.FormEvent) {
    e.preventDefault();
    if (!goalTeamId || !goalPlayerId) {
      toast.error("Select the scoring school and player.");
      return;
    }
    const min = Number(goalMinute);
    if (!Number.isInteger(min) || min < 0 || min > 150) {
      toast.error("Enter a valid goal minute (0–150).");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch(`/api/admin/matches/${match.id}/goals`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          registration_id: goalTeamId,
          player_id: goalPlayerId,
          goal_minute: min,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Could not record goal.");
        return;
      }

      const playerObj = activeSquad.find((p) => p.id === goalPlayerId);
      const schoolName =
        goalTeamId === match.team_a_registration_id
          ? match.team_a_name ?? "Team A"
          : match.team_b_name ?? "Team B";

      setMatch((prev) => ({
        ...prev,
        team_a_score: data.result.team_a_score,
        team_b_score: data.result.team_b_score,
        manual_score_override: false,
      }));
      setGoals((prev) =>
        [
          ...prev,
          {
            id: data.result.goal_id,
            match_id: match.id,
            registration_id: goalTeamId,
            player_id: goalPlayerId,
            goal_minute: min,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            player_name: playerObj?.name ?? "Player",
            player_class: playerObj?.class,
            player_division: playerObj?.division,
            school_name: schoolName,
          },
        ].sort((a, b) => a.goal_minute - b.goal_minute)
      );
      setGoalPlayerId("");
      toast.success(`GOAL! ${playerObj?.name ?? "Player"} (${min}')`);
      await refreshFromServer();
    } catch {
      toast.error("Network error.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveEditGoal() {
    if (!editingGoal) return;
    setBusy(true);
    try {
      const min = Number(editMinute);
      const res = await fetch(
        `/api/admin/matches/${match.id}/goals/${editingGoal.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            registration_id: editTeamId,
            player_id: editPlayerId,
            goal_minute: min,
          }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Could not update goal.");
        return;
      }

      const playerObj = editSquad.find((p) => p.id === editPlayerId);
      const schoolName =
        editTeamId === match.team_a_registration_id
          ? match.team_a_name ?? "Team A"
          : match.team_b_name ?? "Team B";

      setMatch((prev) => ({
        ...prev,
        team_a_score: data.result.team_a_score,
        team_b_score: data.result.team_b_score,
        manual_score_override: false,
      }));
      setGoals((prev) =>
        prev
          .map((g) =>
            g.id === editingGoal.id
              ? {
                  ...g,
                  registration_id: editTeamId,
                  player_id: editPlayerId,
                  goal_minute: min,
                  player_name: playerObj?.name ?? g.player_name,
                  player_class: playerObj?.class,
                  player_division: playerObj?.division,
                  school_name: schoolName,
                }
              : g
          )
          .sort((a, b) => a.goal_minute - b.goal_minute)
      );
      setEditingGoal(null);
      toast.success("Goal updated and score recalculated.");
      await refreshFromServer();
    } catch {
      toast.error("Network error.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteGoal() {
    if (!deleteGoalTarget) return;
    setBusy(true);
    try {
      const res = await fetch(
        `/api/admin/matches/${match.id}/goals/${deleteGoalTarget.id}`,
        { method: "DELETE" }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Could not remove goal.");
        return;
      }
      setGoals((prev) => prev.filter((g) => g.id !== deleteGoalTarget.id));
      setMatch((prev) => ({
        ...prev,
        team_a_score: data.result.team_a_score,
        team_b_score: data.result.team_b_score,
        manual_score_override: false,
      }));
      setDeleteGoalTarget(null);
      toast.success("Goal removed and score updated.");
      await refreshFromServer();
    } catch {
      toast.error("Network error.");
    } finally {
      setBusy(false);
    }
  }

  async function handleManualOverride() {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/matches/${match.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "override_score",
          team_a_score: Number(overrideA),
          team_b_score: Number(overrideB),
          reason: overrideReason,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Could not override score.");
        return;
      }
      setMatch((prev) => ({ ...prev, ...data.match }));
      setOverrideOpen(false);
      setOverrideReason("");
      toast.success("Score updated and logged.");
      await refreshFromServer();
    } catch {
      toast.error("Network error.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCompleteMatch() {
    setBusy(true);
    try {
      const body = isDraw
        ? {
            team_a_penalties: Number(penA),
            team_b_penalties: Number(penB),
          }
        : {};

      const res = await fetch(`/api/admin/matches/${match.id}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Could not complete match.");
        return;
      }

      const winnerId = data.result.winner_registration_id;
      const winnerName =
        winnerId === match.team_a_registration_id
          ? match.team_a_name
          : match.team_b_name;

      setMatch((prev) => ({
        ...prev,
        status: "completed",
        winner_registration_id: winnerId,
        winner_name: winnerName ?? null,
        team_a_penalties: isDraw ? Number(penA) : null,
        team_b_penalties: isDraw ? Number(penB) : null,
        completed_at: new Date().toISOString(),
      }));
      setCompleteOpen(false);
      toast.success(`Match completed! ${winnerName} advances.`);
      await refreshFromServer();
    } catch {
      toast.error("Network error.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="outline" size="sm">
          <Link href="/admin/matches">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            All Matches
          </Link>
        </Button>
        <div className="flex items-center gap-2">
          <CategoryBadge category={match.category} />
          <Badge variant="neutral">{match.round_label}</Badge>
          <MatchStatusBadge status={match.status} />
        </div>
      </div>

      {/* Hero Live Scoreboard */}
      <Card className="relative overflow-hidden border-line-strong bg-gradient-to-br from-[#EAF5FF] via-white to-[#F2F8FE]">
        <PitchWatermark
          subtle
          className="pointer-events-none absolute inset-0 h-full w-full opacity-45"
        />
        <CardContent className="relative z-10 p-6 sm:p-8">
          <div className="grid grid-cols-1 items-center gap-6 sm:grid-cols-12">
            {/* Team A */}
            <div className="flex flex-col items-center text-center sm:col-span-4 gap-3">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-primary text-white font-display text-xl font-extrabold shadow-md">
                {match.team_a_name ? getSchoolInitials(match.team_a_name) : "?"}
              </div>
              <div>
                <h2 className="font-display text-lg sm:text-xl font-extrabold text-ink leading-tight">
                  {match.team_a_name || "TBD"}
                </h2>
                {match.winner_registration_id &&
                  match.winner_registration_id === match.team_a_registration_id && (
                    <Badge variant="success" className="mt-2">
                      <Trophy className="h-3 w-3" /> Winner
                    </Badge>
                  )}
              </div>
            </div>

            {/* Center Score */}
            <div className="flex flex-col items-center justify-center text-center sm:col-span-4">
              <p className="text-[11px] font-bold uppercase tracking-widest text-ink-secondary">
                {match.match_stage === "final"
                  ? "Championship Final"
                  : match.match_stage === "third_place"
                    ? "Third Place Playoff"
                    : `Match #${match.match_number}`}
              </p>
              <div className="mt-2 flex items-center gap-4 font-display text-5xl sm:text-6xl font-extrabold text-ink tabular-nums">
                <span>{match.team_a_score}</span>
                <span className="text-brand-secondary">:</span>
                <span>{match.team_b_score}</span>
              </div>
              {match.team_a_penalties !== null && (
                <Badge variant="neutral" className="mt-2 font-mono">
                  Penalties: {match.team_a_penalties} – {match.team_b_penalties}
                </Badge>
              )}
              {match.manual_score_override && (
                <Badge variant="warning" className="mt-2 text-[10px]">
                  <AlertTriangle className="h-3 w-3" /> Manual score override active
                </Badge>
              )}
            </div>

            {/* Team B */}
            <div className="flex flex-col items-center text-center sm:col-span-4 gap-3">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#1A6FC4] text-white font-display text-xl font-extrabold shadow-md">
                {match.team_b_name ? getSchoolInitials(match.team_b_name) : "?"}
              </div>
              <div>
                <h2 className="font-display text-lg sm:text-xl font-extrabold text-ink leading-tight">
                  {match.team_b_name || "TBD"}
                </h2>
                {match.winner_registration_id &&
                  match.winner_registration_id === match.team_b_registration_id && (
                    <Badge variant="success" className="mt-2">
                      <Trophy className="h-3 w-3" /> Winner
                    </Badge>
                  )}
              </div>
            </div>
          </div>

          {/* Match Controls Bar */}
          {!isCompleted && isReady && (
            <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5 border-t border-line pt-5">
              {match.status === "scheduled" && (
                <Button disabled={busy} onClick={() => handleControl("start")}>
                  <Play className="h-4 w-4" aria-hidden="true" />
                  Start Match
                </Button>
              )}
              {match.status === "live" && (
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => handleControl("pause")}
                >
                  <Pause className="h-4 w-4" aria-hidden="true" />
                  Pause Match
                </Button>
              )}
              {match.status === "paused" && (
                <Button disabled={busy} onClick={() => handleControl("resume")}>
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  Resume Match
                </Button>
              )}

              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  setOverrideA(String(match.team_a_score));
                  setOverrideB(String(match.team_b_score));
                  setOverrideOpen(true);
                }}
              >
                <Edit3 className="h-4 w-4" aria-hidden="true" />
                Manual Score
              </Button>

              <Button
                variant="success"
                disabled={busy}
                onClick={() => setCompleteOpen(true)}
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Complete Match
              </Button>
            </div>
          )}

          {!isReady && (
            <p className="mt-6 text-center text-sm font-medium text-ink-secondary">
              Both teams must advance from earlier rounds before this match can start.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Main Content: Record Goal + Timeline */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Record Goal Panel */}
        <Card className="lg:col-span-5">
          <CardHeader className="border-b border-line/70">
            <CardTitle className="text-base flex items-center gap-2">
              <Plus className="h-4 w-4 text-brand-primary" aria-hidden="true" />
              Record a Goal
            </CardTitle>
            <CardDescription>
              Only players registered in the selected school&apos;s squad can be attributed.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-5">
            {isCompleted ? (
              <p className="text-sm text-ink-secondary">
                This match is completed. Goal recording is locked.
              </p>
            ) : !isReady ? (
              <p className="text-sm text-ink-secondary">
                Waiting for both teams to be assigned.
              </p>
            ) : (
              <form onSubmit={handleRecordGoal} className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Scoring School</Label>
                  <Select
                    value={goalTeamId}
                    onValueChange={(v) => {
                      setGoalTeamId(v);
                      setGoalPlayerId("");
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Choose scoring school" />
                    </SelectTrigger>
                    <SelectContent>
                      {match.team_a_registration_id && (
                        <SelectItem value={match.team_a_registration_id}>
                          {match.team_a_name}
                        </SelectItem>
                      )}
                      {match.team_b_registration_id && (
                        <SelectItem value={match.team_b_registration_id}>
                          {match.team_b_name}
                        </SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>Scorer (Registered Squad)</Label>
                  <Select value={goalPlayerId} onValueChange={setGoalPlayerId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select player" />
                    </SelectTrigger>
                    <SelectContent>
                      {activeSquad.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name} (Class {p.class}-{p.division} ·{" "}
                          {p.player_type === "starting" ? "Start" : "Sub"})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="goal-minute">Goal Minute</Label>
                  <Input
                    id="goal-minute"
                    type="number"
                    min={0}
                    max={150}
                    value={goalMinute}
                    onChange={(e) => setGoalMinute(e.target.value)}
                    className="font-mono"
                    required
                  />
                </div>

                <Button type="submit" className="w-full" disabled={busy || !goalPlayerId}>
                  {busy ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      Save Goal &amp; Update Score
                    </>
                  )}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        {/* Goal Timeline */}
        <Card className="lg:col-span-7">
          <CardHeader className="border-b border-line/70 flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="text-base">Goal Timeline</CardTitle>
              <CardDescription>
                Chronological scoring record ({goals.length} goal{goals.length === 1 ? "" : "s"})
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="pt-5">
            {goals.length === 0 ? (
              <div className="rounded-xl border border-dashed border-line-strong p-8 text-center text-sm text-ink-secondary">
                No goals recorded in this match yet.
              </div>
            ) : (
              <ol className="space-y-3">
                {goals.map((g) => {
                  const isTeamA = g.registration_id === match.team_a_registration_id;
                  return (
                    <li
                      key={g.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface-subtle/60 px-4 py-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="flex h-9 w-11 shrink-0 items-center justify-center rounded-lg bg-brand-primary font-mono text-xs font-extrabold text-white tabular-nums">
                          {g.goal_minute}&apos;
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-bold text-sm text-ink">
                            {g.player_name}
                          </p>
                          <p className="truncate text-xs text-ink-secondary">
                            <Badge
                              variant={isTeamA ? "default" : "neutral"}
                              className="mr-1.5 text-[10px] px-1.5 py-0"
                            >
                              {g.school_name}
                            </Badge>
                            {g.player_class ? `Class ${g.player_class}-${g.player_division}` : ""}
                          </p>
                        </div>
                      </div>

                      {!isCompleted && (
                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            aria-label="Edit goal"
                            onClick={() => {
                              setEditingGoal(g);
                              setEditTeamId(g.registration_id);
                              setEditPlayerId(g.player_id);
                              setEditMinute(String(g.goal_minute));
                            }}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-error hover:bg-error-tint hover:text-error"
                            aria-label="Remove goal"
                            onClick={() => setDeleteGoalTarget(g)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Edit Goal Dialog */}
      <Dialog
        open={Boolean(editingGoal)}
        onOpenChange={(o) => !o && setEditingGoal(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Correct Goal Entry</DialogTitle>
            <DialogDescription>
              Updating a goal automatically recalculates the match score.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>School</Label>
              <Select
                value={editTeamId}
                onValueChange={(v) => {
                  setEditTeamId(v);
                  setEditPlayerId("");
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {match.team_a_registration_id && (
                    <SelectItem value={match.team_a_registration_id}>
                      {match.team_a_name}
                    </SelectItem>
                  )}
                  {match.team_b_registration_id && (
                    <SelectItem value={match.team_b_registration_id}>
                      {match.team_b_name}
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Player</Label>
              <Select value={editPlayerId} onValueChange={setEditPlayerId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select player" />
                </SelectTrigger>
                <SelectContent>
                  {editSquad.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name} (Class {p.class}-{p.division})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Goal Minute</Label>
              <Input
                type="number"
                min={0}
                max={150}
                value={editMinute}
                onChange={(e) => setEditMinute(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingGoal(null)}>
              Cancel
            </Button>
            <Button
              disabled={busy || !editPlayerId}
              onClick={handleSaveEditGoal}
            >
              Save Correction
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Goal Confirm */}
      <AlertDialog
        open={Boolean(deleteGoalTarget)}
        onOpenChange={(o) => !o && setDeleteGoalTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove recorded goal?</AlertDialogTitle>
            <AlertDialogDescription>
              This deletes <strong>{deleteGoalTarget?.player_name}</strong>&apos;s
              goal ({deleteGoalTarget?.goal_minute}&apos;) and recalculates the scoreboard.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteGoal}>
              Remove Goal
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Manual Score Override Dialog */}
      <Dialog open={overrideOpen} onOpenChange={setOverrideOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Manual Score Adjustment</DialogTitle>
            <DialogDescription>
              Use only when a scorer could not be recorded individually. This action is audited.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="truncate">{match.team_a_name}</Label>
              <Input
                type="number"
                min={0}
                max={99}
                value={overrideA}
                onChange={(e) => setOverrideA(e.target.value)}
                className="font-mono text-lg font-bold"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="truncate">{match.team_b_name}</Label>
              <Input
                type="number"
                min={0}
                max={99}
                value={overrideB}
                onChange={(e) => setOverrideB(e.target.value)}
                className="font-mono text-lg font-bold"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="override-reason">Reason for override</Label>
            <Input
              id="override-reason"
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
              placeholder="e.g. Unidentified deflection / match sheet reconciliation"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOverrideOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={busy || overrideReason.trim().length < 3}
              onClick={handleManualOverride}
            >
              Update Score
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Complete Match / Tiebreaker Dialog */}
      <Dialog open={completeOpen} onOpenChange={setCompleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Complete Match</DialogTitle>
            <DialogDescription>
              {isDraw
                ? "The match ended in a draw. Enter penalty shootout scores to advance a winner."
                : "Confirm the final result. The winning team will automatically advance to the next knockout round."}
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-xl border border-line bg-surface-subtle p-4 text-center">
            <p className="text-xs font-semibold text-ink-secondary uppercase tracking-wider">
              Full-Time Score
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold text-ink tabular-nums">
              {match.team_a_name} {match.team_a_score} – {match.team_b_score}{" "}
              {match.team_b_name}
            </p>
          </div>

          {isDraw && (
            <div className="space-y-3 rounded-xl border border-warning/30 bg-warning-tint/60 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-[#9a5504]">
                Penalty Shootout Tiebreaker Required
              </p>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs truncate">{match.team_a_name}</Label>
                  <Input
                    type="number"
                    min={0}
                    max={50}
                    value={penA}
                    onChange={(e) => setPenA(e.target.value)}
                    className="font-mono text-lg font-bold"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs truncate">{match.team_b_name}</Label>
                  <Input
                    type="number"
                    min={0}
                    max={50}
                    value={penB}
                    onChange={(e) => setPenB(e.target.value)}
                    className="font-mono text-lg font-bold"
                  />
                </div>
              </div>
              {Number(penA) === Number(penB) && (
                <p className="text-xs font-semibold text-error">
                  Penalty scores cannot be tied — enter the shootout winner.
                </p>
              )}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setCompleteOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="success"
              disabled={busy || (isDraw && Number(penA) === Number(penB))}
              onClick={handleCompleteMatch}
            >
              {busy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Finalizing...
                </>
              ) : (
                "Confirm Final Result"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
