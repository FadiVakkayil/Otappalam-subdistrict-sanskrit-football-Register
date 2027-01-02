"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Loader2,
  Plus,
  School,
  Search,
  Settings2,
  ShieldCheck,
  Trash2,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import type {
  AdminRole,
  AdminUser,
  School as SchoolRecord,
  TournamentCategory,
  TournamentSettings,
  TournamentStatus,
} from "@/lib/types/database";

export function SettingsClient({
  initialSettings,
  initialSchools,
  initialAdmins,
  currentAdmin,
}: {
  initialSettings: TournamentSettings;
  initialSchools: SchoolRecord[];
  initialAdmins: AdminUser[];
  currentAdmin: AdminUser;
}) {
  const router = useRouter();
  const isSuper = currentAdmin.role === "super_admin";

  // Tournament Settings state
  const [name, setName] = useState(initialSettings.tournament_name);
  const [year, setYear] = useState(String(initialSettings.tournament_year));
  const [regOpen, setRegOpen] = useState(initialSettings.registration_open);
  const [status, setStatus] = useState<TournamentStatus>(
    initialSettings.tournament_status
  );
  const [savingSettings, setSavingSettings] = useState(false);

  // Schools state
  const [schools, setSchools] = useState(initialSchools);
  const [schoolCat, setSchoolCat] = useState<TournamentCategory>("UP");
  const [schoolSearch, setSchoolSearch] = useState("");
  const [newSchoolName, setNewSchoolName] = useState("");
  const [addingSchool, setAddingSchool] = useState(false);

  // Admin accounts state
  const [admins, setAdmins] = useState(initialAdmins);
  const [addAdminOpen, setAddAdminOpen] = useState(false);
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [newAdminName, setNewAdminName] = useState("");
  const [newAdminPassword, setNewAdminPassword] = useState("");
  const [newAdminRole, setNewAdminRole] = useState<AdminRole>("scorekeeper");
  const [creatingAdmin, setCreatingAdmin] = useState(false);

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tournament_name: name,
          tournament_year: Number(year),
          registration_open: regOpen,
          tournament_status: status,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Could not save settings.");
        return;
      }
      toast.success("Tournament settings updated.");
      router.refresh();
    } catch {
      toast.error("Network error.");
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleAddSchool(e: React.FormEvent) {
    e.preventDefault();
    if (newSchoolName.trim().length < 2) {
      toast.error("Enter a school name.");
      return;
    }
    setAddingSchool(true);
    try {
      const res = await fetch("/api/admin/schools", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newSchoolName.trim(),
          category: schoolCat,
          is_active: true,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Could not add school.");
        return;
      }
      setSchools((prev) =>
        [...prev, data.school as SchoolRecord].sort((a, b) =>
          a.name.localeCompare(b.name)
        )
      );
      setNewSchoolName("");
      toast.success("School added.");
      router.refresh();
    } catch {
      toast.error("Network error.");
    } finally {
      setAddingSchool(false);
    }
  }

  async function toggleSchoolActive(school: SchoolRecord) {
    try {
      const res = await fetch(`/api/admin/schools/${school.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !school.is_active }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Could not update school.");
        return;
      }
      setSchools((prev) =>
        prev.map((s) =>
          s.id === school.id ? { ...s, is_active: !school.is_active } : s
        )
      );
      toast.success(
        `${school.name} ${!school.is_active ? "enabled" : "disabled"}.`
      );
    } catch {
      toast.error("Network error.");
    }
  }

  async function deleteSchool(school: SchoolRecord) {
    try {
      const res = await fetch(`/api/admin/schools/${school.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Could not delete school.");
        return;
      }
      setSchools((prev) => prev.filter((s) => s.id !== school.id));
      toast.success(`Removed ${school.name}.`);
    } catch {
      toast.error("Network error.");
    }
  }

  async function handleCreateAdmin(e: React.FormEvent) {
    e.preventDefault();
    setCreatingAdmin(true);
    try {
      const res = await fetch("/api/admin/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: newAdminEmail,
          full_name: newAdminName,
          password: newAdminPassword,
          role: newAdminRole,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Could not create admin account.");
        return;
      }
      setAdmins((prev) => [...prev, data.account as AdminUser]);
      setAddAdminOpen(false);
      setNewAdminEmail("");
      setNewAdminName("");
      setNewAdminPassword("");
      toast.success("Administrator account created.");
      router.refresh();
    } catch {
      toast.error("Network error.");
    } finally {
      setCreatingAdmin(false);
    }
  }

  async function handleRoleChange(account: AdminUser, role: AdminRole) {
    try {
      const res = await fetch(`/api/admin/accounts/${account.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Could not update role.");
        return;
      }
      setAdmins((prev) =>
        prev.map((a) => (a.id === account.id ? { ...a, role } : a))
      );
      toast.success(`Updated role for ${account.email}.`);
    } catch {
      toast.error("Network error.");
    }
  }

  async function handleRemoveAdmin(account: AdminUser) {
    try {
      const res = await fetch(`/api/admin/accounts/${account.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Could not remove account.");
        return;
      }
      setAdmins((prev) => prev.filter((a) => a.id !== account.id));
      toast.success(`Removed ${account.email}.`);
    } catch {
      toast.error("Network error.");
    }
  }

  const filteredSchools = schools.filter(
    (s) =>
      s.category === schoolCat &&
      s.name.toLowerCase().includes(schoolSearch.trim().toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">
          Settings, Schools &amp; Access
        </h1>
        <p className="text-sm text-ink-secondary">
          Configure registration availability, manage participating school lists, and control administrator roles.
        </p>
      </div>

      <Tabs defaultValue="general">
        <TabsList>
          <TabsTrigger value="general">
            <Settings2 className="h-4 w-4 mr-1.5" aria-hidden="true" />
            Tournament
          </TabsTrigger>
          <TabsTrigger value="schools">
            <School className="h-4 w-4 mr-1.5" aria-hidden="true" />
            Schools ({schools.length})
          </TabsTrigger>
          {isSuper && (
            <TabsTrigger value="admins">
              <ShieldCheck className="h-4 w-4 mr-1.5" aria-hidden="true" />
              Admin Accounts ({admins.length})
            </TabsTrigger>
          )}
        </TabsList>

        {/* General Tournament Settings */}
        <TabsContent value="general">
          <Card className="max-w-2xl">
            <CardHeader>
              <CardTitle className="text-base">Tournament Configuration</CardTitle>
              <CardDescription>
                When registration is closed, schools see a Malayalam closure notice on the portal.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={saveSettings} className="space-y-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="t-name">Tournament Name</Label>
                    <Input
                      id="t-name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="t-year">Year</Label>
                    <Input
                      id="t-year"
                      type="number"
                      min={2020}
                      max={2100}
                      value={year}
                      onChange={(e) => setYear(e.target.value)}
                      className="font-mono"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Tournament Status</Label>
                  <Select
                    value={status}
                    onValueChange={(v) => setStatus(v as TournamentStatus)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="upcoming">Upcoming</SelectItem>
                      <SelectItem value="registration">Registration Open</SelectItem>
                      <SelectItem value="live">Matches Live</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center justify-between gap-4 rounded-2xl border border-line bg-surface-subtle/70 p-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Label htmlFor="reg-open-switch" className="text-sm font-bold">
                        Accept School Registrations
                      </Label>
                      <Badge variant={regOpen ? "success" : "error"}>
                        {regOpen ? "Open" : "Closed"}
                      </Badge>
                      {regOpen !== initialSettings.registration_open && (
                        <span className="text-[11px] font-semibold text-[#9a5504]">
                          Unsaved change
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-ink-secondary mt-0.5">
                      Toggle off to close registration immediately across all devices. You can also toggle it from the top bar on any admin page.
                    </p>
                  </div>
                  <Switch
                    id="reg-open-switch"
                    checked={regOpen}
                    onCheckedChange={setRegOpen}
                  />
                </div>

                <Button type="submit" disabled={savingSettings}>
                  {savingSettings ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    "Save Tournament Settings"
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Schools Manager */}
        <TabsContent value="schools" className="space-y-4">
          <Card>
            <CardHeader className="border-b border-line/70 flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <CardTitle className="text-base">Manage Participating Schools</CardTitle>
                <CardDescription>
                  Enable or disable individual schools, or add new schools to a category.
                </CardDescription>
              </div>
              <Tabs
                value={schoolCat}
                onValueChange={(v) => setSchoolCat(v as TournamentCategory)}
              >
                <TabsList>
                  <TabsTrigger value="UP">
                    UP ({schools.filter((s) => s.category === "UP").length})
                  </TabsTrigger>
                  <TabsTrigger value="HS">
                    HS ({schools.filter((s) => s.category === "HS").length})
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </CardHeader>

            <CardContent className="pt-5 space-y-5">
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative flex-1 sm:max-w-xs">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                  <Input
                    value={schoolSearch}
                    onChange={(e) => setSchoolSearch(e.target.value)}
                    placeholder={`Search ${schoolCat} schools...`}
                    className="pl-9"
                  />
                </div>
                <form
                  onSubmit={handleAddSchool}
                  className="flex flex-1 flex-col gap-2 sm:flex-row"
                >
                  <Input
                    value={newSchoolName}
                    onChange={(e) => setNewSchoolName(e.target.value)}
                    placeholder={`Add new ${schoolCat} school name...`}
                    className="flex-1"
                  />
                  <Button type="submit" disabled={addingSchool}>
                    {addingSchool ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    )}
                    Add School
                  </Button>
                </form>
              </div>

              <ul className="divide-y divide-line/70 rounded-xl border border-line overflow-hidden">
                {filteredSchools.map((school) => (
                  <li
                    key={school.id}
                    className="flex flex-wrap items-center justify-between gap-3 bg-surface px-4 py-3 hover:bg-brand-tint/25 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-semibold text-sm text-ink truncate">
                        {school.name}
                      </span>
                      <Badge variant={school.is_active ? "success" : "neutral"}>
                        {school.is_active ? "Active" : "Disabled"}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <Switch
                        checked={school.is_active}
                        onCheckedChange={() => toggleSchoolActive(school)}
                        aria-label={`Toggle ${school.name}`}
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-error hover:bg-error-tint"
                        onClick={() => deleteSchool(school)}
                        aria-label={`Delete ${school.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Admin Accounts & Roles */}
        {isSuper && (
          <TabsContent value="admins">
            <Card>
              <CardHeader className="border-b border-line/70 flex-row flex-wrap items-center justify-between gap-3 space-y-0">
                <div>
                  <CardTitle className="text-base">Administrator Accounts &amp; Roles</CardTitle>
                  <CardDescription>
                    Super Admin can manage accounts; Scorekeepers can only update match scores and goals.
                  </CardDescription>
                </div>
                <Button size="sm" onClick={() => setAddAdminOpen(true)}>
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  Add Admin
                </Button>
              </CardHeader>

              <CardContent className="p-0">
                <ul className="divide-y divide-line/70">
                  {admins.map((acc) => {
                    const isSelf = acc.id === currentAdmin.id;
                    return (
                      <li
                        key={acc.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-ink">
                            {acc.full_name || acc.email}{" "}
                            {isSelf && (
                              <Badge variant="default" className="ml-1.5 text-[10px]">
                                You
                              </Badge>
                            )}
                          </p>
                          <p className="text-xs text-ink-secondary">{acc.email}</p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <Select
                            disabled={isSelf}
                            value={acc.role}
                            onValueChange={(v) =>
                              handleRoleChange(acc, v as AdminRole)
                            }
                          >
                            <SelectTrigger className="w-36 h-9 text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="super_admin">Super Admin</SelectItem>
                              <SelectItem value="admin">Admin</SelectItem>
                              <SelectItem value="scorekeeper">Scorekeeper</SelectItem>
                            </SelectContent>
                          </Select>
                          {!isSelf && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-9 w-9 text-error hover:bg-error-tint"
                              onClick={() => handleRemoveAdmin(acc)}
                              aria-label={`Remove ${acc.email}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>

      {/* Add Admin Account Dialog */}
      <Dialog open={addAdminOpen} onOpenChange={setAddAdminOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Administrator Account</DialogTitle>
            <DialogDescription>
              Creates a verified Supabase Auth account with role-based dashboard access.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateAdmin} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Full Name</Label>
              <Input
                value={newAdminName}
                onChange={(e) => setNewAdminName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input
                type="email"
                value={newAdminEmail}
                onChange={(e) => setNewAdminEmail(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Temporary Password (min 8 chars)</Label>
              <Input
                type="password"
                minLength={8}
                value={newAdminPassword}
                onChange={(e) => setNewAdminPassword(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Role</Label>
              <Select
                value={newAdminRole}
                onValueChange={(v) => setNewAdminRole(v as AdminRole)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="scorekeeper">Scorekeeper</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="super_admin">Super Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddAdminOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={creatingAdmin}>
                {creatingAdmin ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "Create Account"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
