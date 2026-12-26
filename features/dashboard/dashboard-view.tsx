"use client";

import * as React from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ArrowRight,
  BookOpen,
  CalendarCheck2,
  Check,
  CheckCircle2,
  Flame,
  PenLine,
  Plus,
  Sparkles,
  Target,
} from "lucide-react";
import { db, ensureLocalProfile, LOCAL_PROFILE_ID, nowIso } from "@/lib/db";
import {
  formatShortDate,
  formatShortWeekday,
  getLastNDates,
  isHabitScheduledOn,
  toDateKey,
} from "@/lib/date";
import { cn } from "@/lib/utils";
import { GreetingHeader } from "@/components/shared/greeting-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ProgressBar } from "@/components/ui/progress";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { HabitFormDialog } from "@/features/habits/habit-form-dialog";
import { LogTimeDialog } from "@/features/habits/log-time-dialog";
import {
  createHabit,
  toggleHabitCompletion,
  type HabitInput,
} from "@/features/habits/habit-service";
import {
  buildCompletedMap,
  calculateHabitStats,
  formatHours,
  getHabitColorMeta,
  sortHabits,
} from "@/features/habits/habit-utils";
import { getMoodMeta } from "@/features/journal/journal-constants";
import { toggleTaskCompleted } from "@/features/planner/task-service";
import { toast } from "@/stores/toast-store";
import type { Habit } from "@/types";

export function DashboardView() {
  const todayKey = React.useMemo(() => toDateKey(), []);
  const last7Dates = React.useMemo(() => getLastNDates(7, todayKey), [todayKey]);

  const [habitDialogOpen, setHabitDialogOpen] = React.useState(false);
  const [timePromptHabit, setTimePromptHabit] = React.useState<Habit | null>(null);
  const [focusDraft, setFocusDraft] = React.useState("");
  const [focusSaved, setFocusSaved] = React.useState(false);

  const profile = useLiveQuery(() => db.profiles.get(LOCAL_PROFILE_ID), []);
  const allHabits = useLiveQuery(
    () => db.habits.filter((h) => !h.deleted_at && !h.archived).toArray(),
    []
  );
  const allLogs = useLiveQuery(
    () => db.habit_logs.filter((l) => !l.deleted_at).toArray(),
    []
  );
  const recentEntries = useLiveQuery(
    async () => {
      const list = await db.journal_entries
        .filter((e) => !e.deleted_at)
        .reverse()
        .sortBy("updated_at");
      return list.slice(0, 4);
    },
    []
  );
  const allJournalDates = useLiveQuery(
    () => db.journal_entries.filter((e) => !e.deleted_at).toArray(),
    []
  );
  const activeGoals = useLiveQuery(
    () =>
      db.goals
        .filter((g) => !g.deleted_at && g.status === "active")
        .toArray(),
    []
  );
  const todayTasks = useLiveQuery(
    () =>
      db.tasks
        .filter((t) => !t.deleted_at && t.due_date === todayKey)
        .toArray(),
    [todayKey]
  );

  // Sync focus input with local profile
  React.useEffect(() => {
    void ensureLocalProfile();
  }, []);

  React.useEffect(() => {
    if (!profile) return;
    if (profile.daily_focus_date === todayKey) {
      setFocusDraft(profile.daily_focus);
    } else {
      setFocusDraft("");
    }
  }, [profile, todayKey]);

  const completedMap = React.useMemo(
    () => buildCompletedMap(allLogs ?? []),
    [allLogs]
  );

  const scheduledToday = React.useMemo(
    () =>
      sortHabits(
        (allHabits ?? []).filter((h) =>
          isHabitScheduledOn(h.schedule_type, h.schedule_days, todayKey)
        )
      ),
    [allHabits, todayKey]
  );

  const completedTodayCount = React.useMemo(
    () =>
      scheduledToday.filter((h) => completedMap.get(h.id)?.has(todayKey)).length,
    [scheduledToday, completedMap, todayKey]
  );

  const tasksDoneCount = (todayTasks ?? []).filter((t) => t.completed).length;
  const tasksTotalCount = (todayTasks ?? []).length;

  const totalItemsToday = scheduledToday.length + tasksTotalCount;
  const totalDoneToday = completedTodayCount + tasksDoneCount;
  const dailyPercent =
    totalItemsToday > 0 ? Math.round((totalDoneToday / totalItemsToday) * 100) : 0;

  // Real 7-day activity data (habit completions + journal entries)
  const weeklyActivity = React.useMemo(() => {
    const habitCounts = new Map<string, number>();
    for (const log of allLogs ?? []) {
      if (!log.deleted_at && log.completed) {
        habitCounts.set(log.date, (habitCounts.get(log.date) ?? 0) + 1);
      }
    }
    const journalCounts = new Map<string, number>();
    for (const entry of allJournalDates ?? []) {
      journalCounts.set(entry.date, (journalCounts.get(entry.date) ?? 0) + 1);
    }
    const days = last7Dates.map((d) => {
      const habits = habitCounts.get(d) ?? 0;
      const journal = journalCounts.get(d) ?? 0;
      return {
        date: d,
        label: formatShortWeekday(d).slice(0, 3),
        habits,
        journal,
        total: habits + journal,
      };
    });
    const max = Math.max(1, ...days.map((d) => d.total));
    return { days, max };
  }, [allLogs, allJournalDates, last7Dates]);

  const handleSaveFocus = async (e: React.FormEvent) => {
    e.preventDefault();
    await ensureLocalProfile();
    await db.profiles.update(LOCAL_PROFILE_ID, {
      daily_focus: focusDraft.trim(),
      daily_focus_date: todayKey,
      updated_at: nowIso(),
      sync_status: "pending",
    });
    setFocusSaved(true);
    toast("Daily focus updated", { variant: "success" });
    setTimeout(() => setFocusSaved(false), 1800);
  };

  const handleQuickToggle = async (habit: Habit) => {
    const isCompleted = completedMap.get(habit.id)?.has(todayKey) ?? false;
    if (!isCompleted && habit.target_hours && habit.target_hours > 0) {
      setTimePromptHabit(habit);
      return;
    }
    const done = await toggleHabitCompletion(habit.id, todayKey);
    if (done) {
      toast("Habit completed", { description: habit.title, variant: "success" });
    }
  };

  const handleCreateHabit = async (input: HabitInput) => {
    await createHabit(input);
    toast("Habit created", { description: input.title, variant: "success" });
  };

  return (
    <div className="space-y-6">
      <GreetingHeader
        action={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setHabitDialogOpen(true)}
            >
              <Plus className="h-4 w-4" />
              New habit
            </Button>
            <Button asChild size="sm">
              <Link href="/journal">
                <PenLine className="h-3.5 w-3.5" />
                Write entry
              </Link>
            </Button>
          </>
        }
      />

      {/* Daily Focus */}
      <Card>
        <CardContent className="p-4 sm:p-5">
          <form
            onSubmit={handleSaveFocus}
            className="flex flex-col gap-3 sm:flex-row sm:items-center"
          >
            <div className="flex items-center gap-2.5 shrink-0">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-aurora-emerald/25 bg-aurora-emerald/12 text-aurora-emerald">
                <Sparkles className="h-4 w-4" />
              </div>
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Daily Focus
              </span>
            </div>
            <Input
              placeholder="What is the one thing that will make today meaningful?"
              value={focusDraft}
              onChange={(e) => setFocusDraft(e.target.value)}
              aria-label="Daily focus intention"
              className="flex-1"
            />
            <Button type="submit" size="sm" variant="outline" className="shrink-0">
              {focusSaved ? "Saved" : "Set focus"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Top stats row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="eos-surface-hover">
          <CardHeader className="pb-2">
            <CardDescription>Daily Progress</CardDescription>
            <CardTitle className="text-2xl font-semibold tracking-tight">
              {dailyPercent}%
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <ProgressBar value={dailyPercent} label="Daily progress" />
            <p className="text-xs text-muted-foreground">
              {totalDoneToday} of {totalItemsToday} completed today
            </p>
          </CardContent>
        </Card>

        <Card className="eos-surface-hover">
          <CardHeader className="pb-2">
            <CardDescription>Today&apos;s Habits</CardDescription>
            <CardTitle className="text-2xl font-semibold tracking-tight">
              {completedTodayCount} / {scheduledToday.length}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {scheduledToday.length === 0
                ? "Add a habit to start tracking"
                : `${scheduledToday.length - completedTodayCount} remaining`}
            </p>
          </CardContent>
        </Card>

        <Card className="eos-surface-hover">
          <CardHeader className="pb-2">
            <CardDescription>Today&apos;s Tasks</CardDescription>
            <CardTitle className="text-2xl font-semibold tracking-tight">
              {tasksDoneCount} / {tasksTotalCount}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {tasksTotalCount === 0
                ? "Add a task in Daily Planner"
                : `${tasksTotalCount - tasksDoneCount} remaining`}
            </p>
          </CardContent>
        </Card>

        <Card className="eos-surface-hover">
          <CardHeader className="pb-2">
            <CardDescription>Active Goals</CardDescription>
            <CardTitle className="text-2xl font-semibold tracking-tight">
              {(activeGoals ?? []).length}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {(activeGoals ?? []).length === 0
                ? "Create your first goal"
                : "Currently in progress"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main content grid */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Today's Habits interactive checklist */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-aurora-emerald" />
                Today&apos;s Habits
              </CardTitle>
              <CardDescription>
                Check off your scheduled routines directly from here.
              </CardDescription>
            </div>
            <Link
              href="/habits"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              Manage
              <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent>
            {allHabits === undefined ? (
              <div className="h-24 animate-pulse rounded-xl bg-muted/40" />
            ) : scheduledToday.length === 0 ? (
              <div className="eos-inset flex flex-col items-center justify-center rounded-xl py-10 text-center px-4">
                <p className="text-xs text-muted-foreground">
                  No habits scheduled for today yet.
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-3"
                  onClick={() => setHabitDialogOpen(true)}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add a habit
                </Button>
              </div>
            ) : (
              <ul className="space-y-2">
                {scheduledToday.map((habit) => {
                  const completedSet = completedMap.get(habit.id) ?? new Set<string>();
                  const done = completedSet.has(todayKey);
                  const colorMeta = getHabitColorMeta(habit.color);
                  const stats = calculateHabitStats(habit, completedSet, todayKey);
                  return (
                    <li
                      key={habit.id}
                      className="eos-inset flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => handleQuickToggle(habit)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <span
                          className={cn(
                            "flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition-all",
                            done
                              ? "eos-btn-primary border-transparent"
                              : "border-border bg-card/60 text-transparent"
                          )}
                        >
                          <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                        </span>
                        <span
                          className={cn(
                            "h-2 w-2 rounded-full shrink-0",
                            colorMeta.swatch
                          )}
                        />
                        <span
                          className={cn(
                            "truncate text-sm font-medium text-foreground",
                            done && "line-through opacity-65"
                          )}
                        >
                          {habit.title}
                        </span>
                      </button>
                      <span className="inline-flex shrink-0 items-center gap-2 text-[11px] text-muted-foreground">
                        {formatHours(habit.target_hours) && (
                          <span className="eos-inset rounded-md px-1.5 py-0.5 text-[10px] font-medium tabular-nums">
                            {formatHours(habit.target_hours)}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <Flame className="h-3 w-3 text-aurora-emerald" />
                          {stats.currentStreak}d
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Weekly Activity (real data only) */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Weekly Activity</CardTitle>
            <CardDescription>
              Habit completions and journal entries (last 7 days).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex h-36 items-end justify-between gap-2 pt-2">
              {weeklyActivity.days.map((day) => {
                const heightPercent =
                  day.total > 0
                    ? Math.max(16, Math.round((day.total / weeklyActivity.max) * 100))
                    : 6;
                const isToday = day.date === todayKey;
                return (
                  <div
                    key={day.date}
                    title={`${formatShortDate(day.date)}: ${day.habits} habits, ${day.journal} journal`}
                    className="flex flex-1 flex-col items-center gap-2 h-full justify-end"
                  >
                    <span className="text-[10px] font-medium text-muted-foreground">
                      {day.total > 0 ? day.total : ""}
                    </span>
                    <div className="eos-progress-track flex h-24 w-full max-w-[26px] items-end rounded-lg">
                      <div
                        className={cn(
                          "w-full rounded-lg transition-all duration-300",
                          day.total > 0 ? "eos-progress-fill" : "bg-transparent"
                        )}
                        style={{ height: `${heightPercent}%` }}
                      />
                    </div>
                    <span
                      className={cn(
                        "text-[10px] font-medium",
                        isToday ? "text-primary" : "text-muted-foreground"
                      )}
                    >
                      {day.label}
                    </span>
                  </div>
                );
              })}
            </div>
            <p className="text-[11px] text-muted-foreground">
              Calculated live from your IndexedDB activity.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Bottom row: Recent Journal + Goals & Planner pointers */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-aurora-violet" />
                Recent Journal Entries
              </CardTitle>
              <CardDescription>Your latest private reflections.</CardDescription>
            </div>
            <Link
              href="/journal"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              Open journal
              <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent>
            {recentEntries === undefined ? (
              <div className="h-20 animate-pulse rounded-xl bg-muted/40" />
            ) : recentEntries.length === 0 ? (
              <div className="eos-inset rounded-xl p-6 text-center">
                <p className="text-xs text-muted-foreground">
                  No reflections yet. Capture one thought from today.
                </p>
                <Button asChild size="sm" variant="outline" className="mt-3">
                  <Link href="/journal">Write first entry</Link>
                </Button>
              </div>
            ) : (
              <ul className="space-y-2">
                {recentEntries.map((entry) => {
                  const moodMeta = getMoodMeta(entry.mood);
                  return (
                    <li key={entry.id}>
                      <Link
                        href="/journal"
                        className="eos-inset flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 transition-colors hover:border-primary/30"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">
                            {entry.title}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {formatShortDate(entry.date)} · {moodMeta.label}
                          </p>
                        </div>
                        <span
                          className={cn(
                            "h-2 w-2 shrink-0 rounded-full",
                            moodMeta.dot
                          )}
                        />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <Card className="eos-surface-hover">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="flex items-center gap-2">
                <Target className="h-4 w-4 text-aurora-cyan" />
                Active Goals
              </CardTitle>
              <Link
                href="/goals"
                className="text-xs font-medium text-primary hover:underline"
              >
                Open
              </Link>
            </CardHeader>
            <CardContent>
              {(activeGoals ?? []).length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No active goals yet. Create one to start tracking progress.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {(activeGoals ?? []).slice(0, 3).map((goal) => (
                    <li key={goal.id} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-medium text-foreground">
                          {goal.title}
                        </span>
                        <span className="shrink-0 tabular-nums text-muted-foreground">
                          {goal.progress}%
                        </span>
                      </div>
                      <ProgressBar value={goal.progress} label={goal.title} />
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card className="eos-surface-hover">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="flex items-center gap-2">
                <CalendarCheck2 className="h-4 w-4 text-aurora-emerald" />
                Today&apos;s Tasks
              </CardTitle>
              <Link
                href="/planner"
                className="text-xs font-medium text-primary hover:underline"
              >
                Open
              </Link>
            </CardHeader>
            <CardContent>
              {(todayTasks ?? []).length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No tasks scheduled for today yet.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {(todayTasks ?? []).slice(0, 4).map((task) => (
                    <li key={task.id}>
                      <button
                        type="button"
                        onClick={() => void toggleTaskCompleted(task)}
                        className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-xs transition-colors hover:bg-accent/50"
                      >
                        <span
                          className={cn(
                            "flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-all",
                            task.completed
                              ? "eos-btn-primary border-transparent"
                              : "border-border"
                          )}
                        >
                          {task.completed && (
                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                          )}
                        </span>
                        <span
                          className={cn(
                            "truncate text-foreground",
                            task.completed && "line-through opacity-55"
                          )}
                        >
                          {task.title}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <LogTimeDialog
        open={timePromptHabit !== null}
        onOpenChange={(open) => {
          if (!open) setTimePromptHabit(null);
        }}
        habit={timePromptHabit}
        dateKey={todayKey}
        onConfirm={async (hoursSpent) => {
          if (!timePromptHabit) return;
          await toggleHabitCompletion(timePromptHabit.id, todayKey, hoursSpent);
          toast("Habit logged", {
            description: `${timePromptHabit.title} · ${hoursSpent}h`,
            variant: "success",
          });
          setTimePromptHabit(null);
        }}
      />

      <HabitFormDialog
        open={habitDialogOpen}
        onOpenChange={setHabitDialogOpen}
        onSave={handleCreateHabit}
      />
    </div>
  );
}
