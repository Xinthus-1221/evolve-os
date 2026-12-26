"use client";

import * as React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatShortDate } from "@/lib/date";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { Goal } from "@/types";

export function GoalAnalyticsSection({ goals }: { goals: Goal[] }) {
  const analytics = React.useMemo(() => {
    const statusData = [
      { status: "Active", count: goals.filter((g) => g.status === "active").length },
      {
        status: "Completed",
        count: goals.filter((g) => g.status === "completed").length,
      },
      { status: "Paused", count: goals.filter((g) => g.status === "paused").length },
      {
        status: "Archived",
        count: goals.filter((g) => g.status === "archived").length,
      },
    ];

    // Check-in progress snapshots across all goals ordered chronologically
    const snapshots: { date: string; progress: number; goal: string }[] = [];
    for (const g of goals) {
      for (const c of g.check_ins ?? []) {
        snapshots.push({
          date: formatShortDate(c.date),
          progress: c.progress_snapshot,
          goal: g.title,
        });
      }
    }
    const totalMilestones = goals.reduce(
      (sum, g) => sum + (g.milestones?.length ?? 0),
      0
    );
    const completedMilestones = goals.reduce(
      (sum, g) => sum + (g.milestones?.filter((m) => m.completed).length ?? 0),
      0
    );

    return {
      statusData,
      snapshots: snapshots.slice(-14),
      totalMilestones,
      completedMilestones,
      milestoneRate:
        totalMilestones > 0
          ? Math.round((completedMilestones / totalMilestones) * 100)
          : 0,
    };
  }, [goals]);

  if (goals.length === 0) return null;

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle>Goal Status Breakdown</CardTitle>
          <CardDescription>Distribution across all states.</CardDescription>
        </CardHeader>
        <CardContent className="h-44">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={analytics.statusData}
              margin={{ top: 6, right: 6, left: -24, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" />
              <XAxis
                dataKey="status"
                tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "var(--card)",
                  borderColor: "var(--border)",
                  borderRadius: "10px",
                  fontSize: "12px",
                }}
              />
              <Bar dataKey="count" fill="#10b981" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle>Progress Check-in History</CardTitle>
          <CardDescription>
            {analytics.snapshots.length > 0
              ? "Recorded progress snapshots from check-ins."
              : "Log check-ins inside any goal to plot trends."}
          </CardDescription>
        </CardHeader>
        <CardContent className="h-44">
          {analytics.snapshots.length === 0 ? (
            <div className="eos-inset flex h-full items-center justify-center rounded-xl text-xs text-muted-foreground">
              No check-ins logged yet
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={analytics.snapshots}
                margin={{ top: 6, right: 6, left: -24, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="goalCheckinFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.16)" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                />
                <YAxis
                  domain={[0, 100]}
                  unit="%"
                  tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--card)",
                    borderColor: "var(--border)",
                    borderRadius: "10px",
                    fontSize: "12px",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="progress"
                  stroke="#10b981"
                  strokeWidth={2}
                  fill="url(#goalCheckinFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle>Milestone Statistics</CardTitle>
          <CardDescription>Across all active and completed goals.</CardDescription>
        </CardHeader>
        <CardContent className="flex h-44 flex-col justify-center space-y-3">
          <div className="flex items-baseline justify-between">
            <span className="text-3xl font-bold tracking-tight text-foreground">
              {analytics.milestoneRate}%
            </span>
            <span className="text-xs text-muted-foreground">
              {analytics.completedMilestones} / {analytics.totalMilestones} done
            </span>
          </div>
          <div className="eos-progress-track h-2.5 w-full">
            <div
              className="eos-progress-fill h-full"
              style={{ width: `${analytics.milestoneRate}%` }}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {analytics.totalMilestones - analytics.completedMilestones} milestones
            remaining overall.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
