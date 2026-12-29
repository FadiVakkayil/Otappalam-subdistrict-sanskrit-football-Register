"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function OverviewCharts({
  categoryData,
  statusData,
}: {
  categoryData: Array<{
    name: string;
    teams: number;
    starting: number;
    substitutes: number;
  }>;
  statusData: Array<{ name: string; value: number; color: string }>;
}) {
  const hasStatus = statusData.some((s) => s.value > 0);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <Card className="lg:col-span-7">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Category-wise Squad Breakdown</CardTitle>
          <CardDescription>
            Registered teams and player counts across Upper Primary and High School
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-2">
          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={categoryData}
                margin={{ top: 12, right: 12, left: -12, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#DCEAF7" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: "#53677E", fontSize: 12, fontWeight: 600 }}
                  axisLine={{ stroke: "#DCEAF7" }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: "#53677E", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #DCEAF7",
                    boxShadow: "0 12px 24px -10px rgba(21,43,69,0.18)",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="teams" name="Teams" fill="#152B45" radius={[6, 6, 0, 0]} />
                <Bar dataKey="starting" name="Starting Players" fill="#2589E8" radius={[6, 6, 0, 0]} />
                <Bar dataKey="substitutes" name="Substitutes" fill="#65B7F3" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-5 text-xs font-medium text-ink-secondary">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-ink" />
              Teams
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-brand-primary" />
              Starting Players
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-brand-secondary" />
              Substitutes
            </span>
          </div>
        </CardContent>
      </Card>

      <Card className="lg:col-span-5">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Registration Status</CardTitle>
          <CardDescription>
            Distribution of approved, pending, and rejected submissions
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-2">
          {!hasStatus ? (
            <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-line-strong bg-surface-subtle/50 text-center px-6">
              <p className="text-sm font-semibold text-ink">No registrations yet</p>
              <p className="mt-1 text-xs text-ink-secondary">
                Charts will update automatically once schools submit squads.
              </p>
            </div>
          ) : (
            <>
              <div className="h-56 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusData.filter((s) => s.value > 0)}
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={84}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {statusData
                        .filter((s) => s.value > 0)
                        .map((entry, idx) => (
                          <Cell key={idx} fill={entry.color} stroke="none" />
                        ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        borderRadius: "12px",
                        border: "1px solid #DCEAF7",
                        fontSize: "12px",
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-center gap-4 text-xs font-medium text-ink-secondary">
                {statusData.map((s) => (
                  <span key={s.name} className="flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: s.color }}
                    />
                    {s.name}: <strong className="text-ink tabular-nums">{s.value}</strong>
                  </span>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
