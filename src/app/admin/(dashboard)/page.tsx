import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Award,
  CalendarX2,
  CheckCircle2,
  ClipboardList,
  GitBranch,
  GraduationCap,
  Shield,
  Users,
} from "lucide-react";
import { requireAdminPage } from "@/lib/security/auth-guard";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getTournamentSettings } from "@/lib/supabase/queries";
import { OverviewCharts } from "@/components/admin/overview-charts";
import {
  OverviewPendingQueue,
  type PendingQueueItem,
} from "@/components/admin/overview-pending-queue";
import { RegistrationToggleButton } from "@/components/admin/registration-toggle-button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { TournamentCategory } from "@/lib/types/database";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  const admin = await requireAdminPage();
  const canApprove = admin.role === "super_admin" || admin.role === "admin";
  const supabase = getSupabaseAdmin();

  const [
    { settings },
    { data: schools },
    { data: registrations },
    { data: players },
    { data: matches },
  ] = await Promise.all([
    getTournamentSettings(),
    supabase.from("schools").select("id, category, is_active"),
    supabase
      .from("registrations")
      .select("*, schools(name)")
      .order("submitted_at", { ascending: false }),
    supabase.from("players").select("id, registration_id, player_type"),
    supabase.from("matches").select("id, status, category"),
  ]);

  const activeSchools = (schools ?? []).filter((s) => s.is_active);
  const upTotalSchools = activeSchools.filter((s) => s.category === "UP").length;
  const hsTotalSchools = activeSchools.filter((s) => s.category === "HS").length;

  const regs = registrations ?? [];
  const allPlayers = players ?? [];
  const allMatches = (matches ?? []).filter((m) => m.status !== "bye");

  const regCategoryMap = new Map<string, TournamentCategory>();
  const playerCountByReg = new Map<string, number>();
  for (const r of regs) regCategoryMap.set(r.id, r.category as TournamentCategory);
  for (const p of allPlayers) {
    playerCountByReg.set(p.registration_id, (playerCountByReg.get(p.registration_id) ?? 0) + 1);
  }

  const upTeams = regs.filter((r) => r.category === "UP" && r.status !== "rejected").length;
  const hsTeams = regs.filter((r) => r.category === "HS" && r.status !== "rejected").length;
  const pendingRegs = regs.filter((r) => r.status === "pending");
  const approvedRegs = regs.filter((r) => r.status === "approved");
  const rejectedRegs = regs.filter((r) => r.status === "rejected");
  const paidCount = regs.filter((r) => r.payment_status === "paid").length;
  const unpaidCount = regs.length - paidCount;

  const totalStarting = allPlayers.filter((p) => p.player_type === "starting").length;
  const totalSubs = allPlayers.filter((p) => p.player_type === "substitute").length;

  const completedMatches = allMatches.filter((m) => m.status === "completed").length;
  const liveMatches = allMatches.filter((m) => m.status === "live").length;
  const upcomingMatches = allMatches.filter(
    (m) => m.status === "scheduled" || m.status === "live" || m.status === "paused"
  ).length;

  const upBracketExists = (matches ?? []).some((m) => m.category === "UP");
  const hsBracketExists = (matches ?? []).some((m) => m.category === "HS");

  const upStarting = allPlayers.filter(
    (p) => regCategoryMap.get(p.registration_id) === "UP" && p.player_type === "starting"
  ).length;
  const upSubs = allPlayers.filter(
    (p) => regCategoryMap.get(p.registration_id) === "UP" && p.player_type === "substitute"
  ).length;
  const hsStarting = allPlayers.filter(
    (p) => regCategoryMap.get(p.registration_id) === "HS" && p.player_type === "starting"
  ).length;
  const hsSubs = allPlayers.filter(
    (p) => regCategoryMap.get(p.registration_id) === "HS" && p.player_type === "substitute"
  ).length;

  const pendingQueueItems: PendingQueueItem[] = pendingRegs.slice(0, 6).map((reg) => {
    const schoolRel = reg.schools as { name?: string } | { name?: string }[] | null;
    const schoolName = Array.isArray(schoolRel)
      ? schoolRel[0]?.name ?? "School"
      : schoolRel?.name ?? "School";
    return {
      id: reg.id,
      registration_number: reg.registration_number,
      school_name: schoolName,
      category: reg.category as TournamentCategory,
      escorting_teacher_name: reg.escorting_teacher_name,
      submitted_at: reg.submitted_at,
      player_count: playerCountByReg.get(reg.id) ?? 0,
    };
  });

  const regPct =
    activeSchools.length > 0
      ? Math.min(100, Math.round(((upTeams + hsTeams) / activeSchools.length) * 100))
      : 0;
  const upPct = upTotalSchools > 0 ? Math.min(100, Math.round((upTeams / upTotalSchools) * 100)) : 0;
  const hsPct = hsTotalSchools > 0 ? Math.min(100, Math.round((hsTeams / hsTotalSchools) * 100)) : 0;

  // Guided 4-stage tournament workflow tracker
  const workflow = [
    {
      step: 1,
      title: "Review Teams",
      desc:
        pendingRegs.length > 0
          ? `${pendingRegs.length} pending approval`
          : `${approvedRegs.length} schools approved`,
      done: regs.length > 0 && pendingRegs.length === 0,
      href: "/admin/registrations",
      icon: ClipboardList,
    },
    {
      step: 2,
      title: "Generate Brackets",
      desc:
        upBracketExists && hsBracketExists
          ? "UP & HS brackets ready"
          : upBracketExists
            ? "UP ready · HS pending"
            : hsBracketExists
              ? "HS ready · UP pending"
              : "No brackets saved yet",
      done: upBracketExists && hsBracketExists,
      href: "/admin/fixtures",
      icon: GitBranch,
    },
    {
      step: 3,
      title: "Score Matches",
      desc:
        allMatches.length === 0
          ? "Generate fixtures first"
          : liveMatches > 0
            ? `${liveMatches} live · ${completedMatches}/${allMatches.length} done`
            : `${completedMatches}/${allMatches.length} completed`,
      done: allMatches.length > 0 && completedMatches === allMatches.length,
      href: "/admin/matches",
      icon: Activity,
    },
    {
      step: 4,
      title: "Publish Results",
      desc:
        settings.up_results_published && settings.hs_results_published
          ? "Both divisions live"
          : settings.up_results_published || settings.hs_results_published
            ? "Partially published"
            : "Unpublished",
      done: settings.up_results_published && settings.hs_results_published,
      href: "/admin/results",
      icon: Award,
    },
  ];

  const categoryData = [
    { name: "Upper Primary", teams: upTeams, starting: upStarting, substitutes: upSubs },
    { name: "High School", teams: hsTeams, starting: hsStarting, substitutes: hsSubs },
  ];

  const statusData = [
    { name: "Approved", value: approvedRegs.length, color: "#16A36A" },
    { name: "Pending", value: pendingRegs.length, color: "#D97706" },
    { name: "Rejected", value: rejectedRegs.length, color: "#E5484D" },
  ];

  return (
    <div className="space-y-6">
      {/* Compact Command Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-brand-primary">
            {settings.tournament_name} · {settings.tournament_year}
          </p>
          <h1 className="mt-0.5 font-display text-2xl font-extrabold tracking-tight text-ink sm:text-[26px]">
            Command Center
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {canApprove && (
            <RegistrationToggleButton
              registrationOpen={settings.registration_open}
              variant="button"
            />
          )}
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/matches">
              <Activity className="h-4 w-4" aria-hidden="true" />
              Scorekeeper
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/admin/registrations">
              Manage Teams
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>

      {!settings.registration_open && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-error/25 bg-error-tint/70 px-4 py-3 text-sm text-[#8d1f23]"
        >
          <div className="flex items-center gap-2.5">
            <CalendarX2 className="h-4.5 w-4.5 shrink-0 text-error" aria-hidden="true" />
            <span>
              <strong>Registrations are currently closed.</strong> Schools see a closure notice and cannot submit new entries.
            </span>
          </div>
          {canApprove && (
            <span className="text-xs font-semibold text-[#8d1f23]/80">
              Use &ldquo;Open Registration&rdquo; above to reopen anytime.
            </span>
          )}
        </div>
      )}

      {/* Guided 4-Step Tournament Progress Bar */}
      <section
        aria-label="Tournament progress checklist"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        {workflow.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.step}
              href={item.href}
              className={cn(
                "group flex items-start gap-3 rounded-2xl border bg-surface p-4 transition-all hover:shadow-[var(--shadow-card-hover)]",
                item.done
                  ? "border-success/35 bg-gradient-to-br from-success-tint/45 to-surface"
                  : "border-line hover:border-brand-primary/50"
              )}
            >
              <div
                className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors",
                  item.done
                    ? "bg-success text-white"
                    : "bg-brand-tint text-brand-primary group-hover:bg-brand-primary group-hover:text-white"
                )}
              >
                {item.done ? (
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Icon className="h-5 w-5" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                    Step {item.step}
                  </span>
                  {item.done && (
                    <Badge variant="success" className="text-[10px] px-1.5 py-0">
                      Done
                    </Badge>
                  )}
                </div>
                <p className="mt-0.5 font-display text-sm font-bold text-ink">
                  {item.title}
                </p>
                <p className="mt-0.5 truncate text-xs text-ink-secondary">
                  {item.desc}
                </p>
              </div>
            </Link>
          );
        })}
      </section>

      {/* Clean 4-Card Summary Strip (Replaces cluttered 9-box wall!) */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
              Total Schools
            </p>
            <ClipboardList className="h-4 w-4 text-brand-primary" aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-3xl font-extrabold text-ink tabular-nums">
              {regs.length}
            </span>
            <span className="text-xs font-semibold text-ink-secondary">
              of {activeSchools.length} active
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-brand-tint">
            <div
              className="h-full rounded-full bg-brand-primary transition-all"
              style={{ width: `${regPct}%` }}
            />
          </div>
          <p className="mt-2 text-[11px] font-medium text-ink-secondary">
            {approvedRegs.length} approved · {pendingRegs.length} pending
          </p>
          <p className="mt-0.5 text-[11px] font-semibold">
            <span className="text-success">{paidCount} paid</span>
            <span className="text-ink-muted"> · </span>
            <span className="text-error">{unpaidCount} unpaid</span>
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
              Upper Primary
            </p>
            <Shield className="h-4 w-4 text-brand-primary" aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-3xl font-extrabold text-ink tabular-nums">
              {upTeams}
            </span>
            <span className="text-xs font-semibold text-ink-secondary">
              / {upTotalSchools} teams
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-brand-tint">
            <div
              className="h-full rounded-full bg-[#2589E8]"
              style={{ width: `${upPct}%` }}
            />
          </div>
          <p className="mt-2 text-[11px] font-medium text-ink-secondary">
            {upStarting + upSubs} players ({upStarting} start · {upSubs} sub)
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
              High School
            </p>
            <GraduationCap className="h-4 w-4 text-[#175EA8]" aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-3xl font-extrabold text-ink tabular-nums">
              {hsTeams}
            </span>
            <span className="text-xs font-semibold text-ink-secondary">
              / {hsTotalSchools} teams
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-brand-tint">
            <div
              className="h-full rounded-full bg-[#175EA8]"
              style={{ width: `${hsPct}%` }}
            />
          </div>
          <p className="mt-2 text-[11px] font-medium text-ink-secondary">
            {hsStarting + hsSubs} players ({hsStarting} start · {hsSubs} sub)
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-ink-secondary">
              Players &amp; Matches
            </p>
            <Users className="h-4 w-4 text-success" aria-hidden="true" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-3xl font-extrabold text-ink tabular-nums">
              {allPlayers.length}
            </span>
            <span className="text-xs font-semibold text-ink-secondary">
              registered players
            </span>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <Badge variant="default" className="text-[10.5px] font-mono">
              {totalStarting} Start
            </Badge>
            <Badge variant="neutral" className="text-[10.5px] font-mono">
              {totalSubs} Sub
            </Badge>
            <Badge variant="success" className="text-[10.5px] font-mono">
              {completedMatches}/{allMatches.length} Matches
            </Badge>
          </div>
          <p className="mt-1.5 text-[11px] font-medium text-ink-secondary">
            {upcomingMatches} upcoming / active
          </p>
        </Card>
      </section>

      {/* Main Split: Actionable Pending Queue + Live Status Summary */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <Card className="xl:col-span-7">
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0 border-b border-line/70 pb-4">
            <div>
              <CardTitle className="text-base">Pending Approval Queue</CardTitle>
              <CardDescription>
                Review and approve school squads directly without leaving this page
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/admin/registrations">
                View all ({regs.length})
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="pt-4">
            <OverviewPendingQueue
              initialItems={pendingQueueItems}
              allPendingIds={pendingRegs.map((r) => r.id)}
              canApprove={canApprove}
            />
          </CardContent>
        </Card>

        <Card className="xl:col-span-5">
          <CardHeader className="border-b border-line/70 pb-4">
            <CardTitle className="text-base">Quick Actions</CardTitle>
            <CardDescription>
              Jump directly to common matchday tasks
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-2.5 pt-4">
            {[
              {
                href: "/admin/registrations",
                title: "Bulk Review & Export CSV",
                desc: "Filter UP/HS, preview squads, export Excel-ready CSV",
                icon: ClipboardList,
              },
              {
                href: "/admin/fixtures",
                title: "Generate Knockout Brackets",
                desc: `UP: ${upTeams} teams · HS: ${hsTeams} teams`,
                icon: GitBranch,
              },
              {
                href: "/admin/matches",
                title: "Open Live Scorekeeper",
                desc: `${liveMatches} live · ${upcomingMatches} waiting`,
                icon: Activity,
              },
              {
                href: "/admin/results",
                title: "Awards & Publish Podium",
                desc: "Auto-derived standings & Top Scorer tally",
                icon: Award,
              },
            ].map((act) => {
              const Icon = act.icon;
              return (
                <Link
                  key={act.href}
                  href={act.href}
                  className="group flex items-center gap-3.5 rounded-xl border border-line bg-surface-subtle/50 p-3.5 transition-all hover:border-brand-primary/50 hover:bg-brand-tint/45"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface text-brand-primary shadow-sm ring-1 ring-line group-hover:bg-brand-primary group-hover:text-white group-hover:ring-brand-primary transition-colors">
                    <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-ink">{act.title}</p>
                    <p className="truncate text-xs text-ink-secondary">{act.desc}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-ink-muted group-hover:translate-x-0.5 group-hover:text-brand-primary transition-all" />
                </Link>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* Analytics Charts */}
      <OverviewCharts categoryData={categoryData} statusData={statusData} />
    </div>
  );
}
