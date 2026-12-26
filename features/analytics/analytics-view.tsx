"use client";

import * as React from "react";
import { useLiveQuery } from "dexie-react-hooks";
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
import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  Clock,
  Target,
} from "lucide-react";
import { db } from "@/lib/db";
import {
  formatShortDate,
  getLastNDates,
  isHabitScheduledOn,
  toDateKey,
} from "@/lib/date";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/shared/page-header";
import { ProgressBar } from "@/components/ui/progress";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function AnalyticsView() {
  const todayKey = React.useMemo(() => toDateKey(), []);
  const [range, setRange] = React.useState<7 | 30>(30);

  const habits = useLiveQuery(
    () => db.habits.filter((h) => !h.deleted_at && !h.archived).toArray(),
    []
  );
  const logs = useLiveQuery(
    () => db.habit_logs.filter((l) => !l.deleted_at).toArray(),
    []
  );
  const entries = useLiveQuery(
    () => db.journal_entries.filter((e) => !e.deleted_at).toArray(),
    []
  );
  const goals = useLiveQuery(
    () => db.goals.filter((g) => !g.deleted_at).toArray(),
    []
  );
  const tasks = useLiveQuery(
    () => db.tasks.filter((t) => !t.deleted_at).toArray(),
    []
  );

  const rangeDates = React.useMemo(
    () => getLastNDates(range, todayKey),
    [range, todayKey]
  );
  const last90Dates = React.useMemo(
    () => getLastNDates(90, todayKey),
    [todayKey]
  );

  const computed = React.useMemo(() => {
    const activeHabits = habits ?? [];
    const habitLogs = (logs ?? []).filter((l) => l.completed);
    const journalList = entries ?? [];
    const goalList = goals ?? [];
    const taskList = tasks ?? [];

    // Logs indexed by habit_id:date
    const doneByKey = new Set(habitLogs.map((l) => `${l.habit_id}:${l.date}`));
    const hoursByDate = new Map<string, number>();
    let totalHoursLogged = 0;

    for (const l of habitLogs) {
      if (l.hours_spent && l.hours_spent > 0) {
        hoursByDate.set(l.date, (hoursByDate.get(l.date) ?? 0) + l.hours_spent);
      }
    }

    const journalByDate = new Map<string, number>();
    for (const e of journalList) {
      journalByDate.set(e.date, (journalByDate.get(e.date) ?? 0) + 1);
    }

    const taskDoneByDate = new Map<string, number>();
    for (const t of taskList) {
      if (t.completed && t.completed_at) {
        const dk = toDateKey(new Date(t.completed_at));
        taskDoneByDate.set(dk, (taskDoneByDate.get(dk) ?? 0) + 1);
      }
    }

    let rangeScheduled = 0;
    let rangeCompleted = 0;
    let rangeJournalCount = 0;

    const trendData = rangeDates.map((dateKey) => {
      let scheduled = 0;
      let completed = 0;
      for (const h of activeHabits) {
        if (isHabitScheduledOn(h.schedule_type, h.schedule_days, dateKey)) {
          scheduled++;
          if (doneByKey.has(`${h.id}:${dateKey}`)) completed++;
        }
      }
      rangeScheduled += scheduled;
      rangeCompleted += completed;
      const hrs = Number((hoursByDate.get(dateKey) ?? 0).toFixed(2));
      totalHoursLogged += hrs;
      const jCount = journalByDate.get(dateKey) ?? 0;
      rangeJournalCount += jCount;

      return {
        date: formatShortDate(dateKey),
        rate: scheduled > 0 ? Math.round((completed / scheduled) * 100) : 0,
        completed,
        journal: jCount,
        hours: hrs,
      };
    });

    const habitRate =
      rangeScheduled > 0
        ? Math.round((rangeCompleted / rangeScheduled) * 100)
        : 0;

    const goalCompleted = goalList.filter((g) => g.status === "completed").length;
    const goalRate =
      goalList.length > 0
        ? Math.round((goalCompleted / goalList.length) * 100)
        : 0;

    const taskCompleted = taskList.filter((t) => t.completed).length;
    const taskRate =
      taskList.length > 0
        ? Math.round((taskCompleted / taskList.length) * 100)
        : 0;

    // 90-day activity heatmap counts
    const heatmap = last90Dates.map((d) => {
      const hCount = activeHabits.filter((h) => doneByKey.has(`${h.id}:${d}`)).length;
      const jCount = journalByDate.get(d) ?? 0;
      const tCount = taskDoneByDate.get(d) ?? 0;
      return {
        dateKey: d,
        label: formatShortDate(d),
        total: hCount + jCount + tCount,
        hCount,
        jCount,
        tCount,
      };
    });

    return {
      trendData,
      habitRate,
      rangeCompleted,
      rangeScheduled,
      totalHoursLogged: Number(totalHoursLogged.toFixed(1)),
      rangeJournalCount,
      goalTotal: goalList.length,
      goalCompleted,
      goalRate,
      taskTotal: taskList.length,
      taskCompleted,
      taskRate,
      heatmap,
    };
  }, [habits, logs, entries, goals, tasks, rangeDates, last90Dates]);

  const heatColor = (total: number) => {
    if (total === 0) return "bg-muted/70 dark:bg-white/[0.04]";
    if (total <= 2) return "bg-emerald-500/30";
    if (total <= 5) return "bg-emerald-500/55";
    return "bg-emerald-400";
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        description="Real personal growth insights calculated directly from your local data."
        action={
          <div className="eos-inset inline-flex items-center gap-1 rounded-full p-1">
            {([7, 30] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setRange(days)}
                className={cn(
                  "rounded-full px-3.5 py-1 text-xs font-medium transition-all",
                  range === days
                    ? "eos-btn-primary"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {days}D
              </button>
            ))}
          </div>
        }
      />

      {/* Top KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
              Habit Completion ({range}D)
            </CardDescription>
            <CardTitle className="text-2xl font-semibold">
              {computed.habitRate}%
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <ProgressBar value={computed.habitRate} label="Habit completion rate" />
            <p className="text-xs text-muted-foreground">
              {computed.rangeCompleted} of {computed.rangeScheduled} scheduled
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-aurora-cyan" />
              Hours Logged ({range}D)
            </CardDescription>
            <CardTitle className="text-2xl font-semibold">
              {computed.totalHoursLogged}h
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Sum of timed habit sessions
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <BookOpen className="h-3.5 w-3.5 text-aurora-violet" />
              Journal Entries ({range}D)
            </CardDescription>
            <CardTitle className="text-2xl font-semibold">
              {computed.rangeJournalCount}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Reflections written in window
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Target className="h-3.5 w-3.5 text-primary" />
              Goal &amp; Task Rate
            </CardDescription>
            <CardTitle className="text-2xl font-semibold">
              {computed.taskRate}%
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {computed.taskCompleted}/{computed.taskTotal} tasks ·{" "}
              {computed.goalCompleted}/{computed.goalTotal} goals
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts row */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Habit Completion Trend */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-primary" />
              Habit Completion Trend
            </CardTitle>
            <CardDescription>
              Daily completion percentage over the last {range} days.
            </CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={computed.trendData}
                margin={{ top: 6, right: 8, left: -20, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="habitTrendFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(148,163,184,0.16)"
                />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                  interval="preserveStartEnd"
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                  unit="%"
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--card)",
                    borderColor: "var(--border)",
                    borderRadius: "12px",
                    fontSize: "12px",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="rate"
                  name="Completion %"
                  stroke="#10b981"
                  strokeWidth={2.2}
                  fill="url(#habitTrendFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Journal Writing Frequency */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-aurora-violet" />
              Journal Writing Frequency
            </CardTitle>
            <CardDescription>
              Number of reflections logged per day ({range}D).
            </CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={computed.trendData}
                margin={{ top: 6, right: 8, left: -24, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(148,163,184,0.16)"
                />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                  interval="preserveStartEnd"
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--card)",
                    borderColor: "var(--border)",
                    borderRadius: "12px",
                    fontSize: "12px",
                  }}
                />
                <Bar
                  dataKey="journal"
                  name="Entries"
                  fill="#a78bfa"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Completion Rates + 90-day Activity Calendar */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Goal &amp; Task Progress</CardTitle>
            <CardDescription>All-time completion breakdown.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Goals completed</span>
                <span className="font-semibold text-foreground tabular-nums">
                  {computed.goalCompleted} / {computed.goalTotal} ({computed.goalRate}%)
                </span>
              </div>
              <ProgressBar value={computed.goalRate} label="Goal completion rate" />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Tasks completed</span>
                <span className="font-semibold text-foreground tabular-nums">
                  {computed.taskCompleted} / {computed.taskTotal} ({computed.taskRate}%)
                </span>
              </div>
              <ProgressBar value={computed.taskRate} label="Task completion rate" />
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>90-Day Activity Calendar</CardTitle>
            <CardDescription>
              Combined daily habit completions, journal entries, and finished tasks.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-15 gap-1.5 sm:grid-cols-18">
              {computed.heatmap.map((cell) => (
                <div
                  key={cell.dateKey}
                  title={`${cell.label}: ${cell.hCount} habits, ${cell.jCount} journal, ${cell.tCount} tasks`}
                  className={cn(
                    "aspect-square rounded-[4px] border border-border/30 transition-transform hover:scale-110",
                    heatColor(cell.total)
                  )}
                />
              ))}
            </div>
            <div className="flex items-center justify-end gap-1.5 text-[10px] text-muted-foreground">
              <span>Less</span>
              <span className="h-2.5 w-2.5 rounded-[2px] bg-muted/70 dark:bg-white/[0.04]" />
              <span className="h-2.5 w-2.5 rounded-[2px] bg-emerald-500/30" />
              <span className="h-2.5 w-2.5 rounded-[2px] bg-emerald-500/55" />
              <span className="h-2.5 w-2.5 rounded-[2px] bg-emerald-400" />
              <span>More</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
