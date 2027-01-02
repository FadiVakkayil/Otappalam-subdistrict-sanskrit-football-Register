"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Award,
  ChevronRight,
  ClipboardList,
  ExternalLink,
  GitBranch,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { BrandLogo } from "@/components/brand/brand-logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RegistrationToggleButton } from "@/components/admin/registration-toggle-button";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import type { AdminRole } from "@/lib/types/database";

const ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: "Super Admin",
  admin: "Organizer",
  scorekeeper: "Scorekeeper",
};

interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
  roles?: AdminRole[];
  badgeKey?: "pending" | "live";
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: "Command Center",
    items: [
      {
        href: "/admin",
        label: "Overview",
        shortLabel: "Home",
        icon: LayoutDashboard,
      },
      {
        href: "/admin/registrations",
        label: "Registrations",
        shortLabel: "Teams",
        icon: ClipboardList,
        badgeKey: "pending",
      },
    ],
  },
  {
    title: "Tournament Ops",
    items: [
      {
        href: "/admin/fixtures",
        label: "Fixtures & Bracket",
        shortLabel: "Bracket",
        icon: GitBranch,
      },
      {
        href: "/admin/matches",
        label: "Live Scorekeeping",
        shortLabel: "Matches",
        icon: Activity,
        badgeKey: "live",
      },
      {
        href: "/admin/results",
        label: "Results & Awards",
        shortLabel: "Results",
        icon: Award,
      },
    ],
  },
  {
    title: "Administration",
    items: [
      {
        href: "/admin/settings",
        label: "Settings & Schools",
        shortLabel: "Settings",
        icon: Settings,
        roles: ["super_admin", "admin"],
      },
      {
        href: "/admin/audit-logs",
        label: "Audit Logs",
        shortLabel: "Logs",
        icon: History,
        roles: ["super_admin", "admin"],
      },
    ],
  },
];

export interface AdminShellCounts {
  pendingRegistrations: number;
  liveMatches: number;
  totalSchoolsRegistered: number;
}

export function AdminShell({
  admin,
  tournamentName,
  registrationOpen,
  counts,
  children,
}: {
  admin: { id: string; email: string; full_name: string; role: AdminRole };
  tournamentName: string;
  registrationOpen: boolean;
  counts: AdminShellCounts;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const filteredGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter(
      (item) => !item.roles || item.roles.includes(admin.role)
    ),
  })).filter((g) => g.items.length > 0);

  const allVisibleItems = filteredGroups.flatMap((g) => g.items);

  function isActive(href: string) {
    if (href === "/admin") return pathname === "/admin";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const currentItem = allVisibleItems.find((i) => isActive(i.href));

  const mobileTabItems = [
    allVisibleItems.find((i) => i.href === "/admin"),
    allVisibleItems.find((i) => i.href === "/admin/registrations"),
    allVisibleItems.find((i) => i.href === "/admin/fixtures"),
    allVisibleItems.find((i) => i.href === "/admin/matches"),
    allVisibleItems.find((i) => i.href === "/admin/results"),
  ].filter(Boolean) as NavItem[];

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/admin/logout", { method: "POST" });
      toast.success("Signed out");
      router.push("/admin/login");
      router.refresh();
    } catch {
      toast.error("Could not sign out cleanly.");
      setLoggingOut(false);
    }
  }

  function renderBadge(item: NavItem, active: boolean) {
    if (item.badgeKey === "pending" && counts.pendingRegistrations > 0) {
      return (
        <span
          className={cn(
            "ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 font-mono text-[11px] font-bold tabular-nums",
            active
              ? "bg-white/25 text-white"
              : "bg-warning-tint text-[#9a5504] border border-warning/25"
          )}
        >
          {counts.pendingRegistrations}
        </span>
      );
    }
    if (item.badgeKey === "live" && counts.liveMatches > 0) {
      return (
        <span
          className={cn(
            "ml-auto inline-flex h-5 items-center gap-1 rounded-full px-1.5 font-mono text-[11px] font-bold tabular-nums",
            active
              ? "bg-white/25 text-white"
              : "bg-error-tint text-[#b92d32] border border-error/25"
          )}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse" />
          {counts.liveMatches}
        </span>
      );
    }
    return null;
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-surface">
      {/* Brand Header */}
      <div className="flex h-16 shrink-0 items-center gap-3 border-b border-line px-4">
        <BrandLogo size="sm" />
        <div className="min-w-0 leading-tight">
          <p className="truncate font-display text-sm font-extrabold text-ink">
            {tournamentName}
          </p>
          <p className="flex items-center gap-1 text-[11px] font-semibold text-brand-primary">
            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
            Tournament Console
          </p>
        </div>
      </div>

      {/* Grouped Navigation */}
      <nav
        aria-label="Admin navigation"
        className="flex-1 space-y-5 overflow-y-auto px-3 py-4"
      >
        {filteredGroups.map((group) => (
          <div key={group.title} className="space-y-1">
            <p className="px-3 pb-1 text-[10px] font-extrabold uppercase tracking-[0.09em] text-ink-muted">
              {group.title}
            </p>
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] font-semibold transition-all",
                    active
                      ? "bg-brand-primary text-white shadow-[0_8px_18px_-8px_rgba(37,137,232,0.7)]"
                      : "text-ink-secondary hover:bg-brand-tint/75 hover:text-ink"
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-transform group-hover:scale-105",
                      active ? "text-white" : "text-ink-muted group-hover:text-brand-primary"
                    )}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                  {renderBadge(item, active)}
                </Link>
              );
            })}
          </div>
        ))}

        {/* Quick External Links */}
        <div className="space-y-1 border-t border-line pt-4">
          <p className="px-3 pb-1 text-[10px] font-extrabold uppercase tracking-[0.09em] text-ink-muted">
            Live Site
          </p>
          <Link
            href="/"
            target="_blank"
            className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink"
          >
            <span>Registration Portal</span>
            <ExternalLink className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
          </Link>
          <Link
            href="/results"
            target="_blank"
            className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink"
          >
            <span>Public Results Podium</span>
            <ExternalLink className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
          </Link>
        </div>
      </nav>

      {/* Account Footer */}
      <div className="shrink-0 border-t border-line bg-surface-subtle/60 p-3.5 space-y-2.5">
        <div className="flex items-center gap-2.5 px-1">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-tint font-display text-xs font-extrabold text-brand-primary">
            {(admin.full_name || admin.email).slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-ink">
              {admin.full_name || admin.email}
            </p>
            <p className="truncate text-[11px] text-ink-secondary">
              {ROLE_LABELS[admin.role]}
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="w-full h-9 bg-surface"
          disabled={loggingOut}
          onClick={handleLogout}
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          {loggingOut ? "Signing out..." : "Sign Out"}
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-dvh bg-[#F4F8FD]">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:flex lg:w-[252px] lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 border-r border-line bg-surface no-print z-40">
        {sidebarContent}
      </aside>

      {/* Main Column */}
      <div className="flex flex-1 flex-col lg:pl-[252px] min-w-0">
        {/* Clean Contextual Top Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line/90 bg-surface/92 px-4 backdrop-blur-md sm:px-6 lg:px-8 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  className="lg:hidden shrink-0 h-9 w-9"
                  aria-label="Open admin menu"
                >
                  <Menu className="h-4.5 w-4.5" aria-hidden="true" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="p-0 w-72">
                <SheetTitle className="sr-only">Admin Navigation</SheetTitle>
                {sidebarContent}
              </SheetContent>
            </Sheet>

            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm min-w-0">
              <Link
                href="/admin"
                className="hidden sm:inline font-medium text-ink-secondary hover:text-ink transition-colors"
              >
                Admin
              </Link>
              <ChevronRight
                className="hidden sm:inline h-3.5 w-3.5 text-ink-muted shrink-0"
                aria-hidden="true"
              />
              <span className="truncate font-display font-bold text-ink">
                {currentItem?.label || "Dashboard"}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {counts.liveMatches > 0 && (
              <Link href="/admin/matches">
                <Badge variant="live" className="py-1 px-2.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-error animate-pulse" />
                  {counts.liveMatches} Live
                </Badge>
              </Link>
            )}

            {admin.role === "scorekeeper" ? (
              <Badge
                variant={registrationOpen ? "success" : "error"}
                className="py-1 px-2.5"
              >
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    registrationOpen ? "bg-success" : "bg-error"
                  )}
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">
                  {registrationOpen ? "Reg Open" : "Reg Closed"}
                </span>
                <span className="sm:hidden">
                  {registrationOpen ? "Open" : "Closed"}
                </span>
              </Badge>
            ) : (
              <RegistrationToggleButton
                registrationOpen={registrationOpen}
                variant="pill"
              />
            )}

            {admin.role !== "scorekeeper" && (
              <Button asChild size="sm" variant="secondary" className="hidden sm:inline-flex h-8">
                <Link href="/admin/fixtures">
                  <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                  Brackets
                </Link>
              </Button>
            )}
          </div>
        </header>

        {/* Main Workspace Canvas */}
        <main className="flex-1 px-4 py-5 pb-24 sm:px-6 sm:py-6 lg:px-8 lg:pb-10 max-w-[1380px] w-full mx-auto min-w-0">
          {children}
        </main>

        {/* Mobile Bottom Quick-Nav Bar (Touchline-friendly!) */}
        <nav
          aria-label="Mobile quick navigation"
          className="fixed bottom-0 inset-x-0 z-30 flex items-center justify-around border-t border-line bg-surface/95 px-1 py-1.5 backdrop-blur-md lg:hidden no-print shadow-[0_-8px_24px_-12px_rgba(21,43,69,0.18)]"
        >
          {mobileTabItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-[10.5px] font-semibold transition-colors",
                  active ? "text-brand-primary" : "text-ink-muted hover:text-ink"
                )}
              >
                <span className="relative">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  {item.badgeKey === "pending" && counts.pendingRegistrations > 0 && (
                    <span className="absolute -right-2 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-warning px-1 font-mono text-[9px] font-bold text-white">
                      {counts.pendingRegistrations > 99 ? "99+" : counts.pendingRegistrations}
                    </span>
                  )}
                  {item.badgeKey === "live" && counts.liveMatches > 0 && (
                    <span className="absolute -right-1.5 -top-1 h-2.5 w-2.5 rounded-full bg-error ring-2 ring-surface animate-pulse" />
                  )}
                </span>
                <span className="truncate">{item.shortLabel}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
