"use client";

import * as React from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Archive,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Plus,
  Sparkles,
} from "lucide-react";
import { db } from "@/lib/db";
import {
  formatShortDate,
  getMonthDays,
  getMonthName,
  isHabitScheduledOn,
  toDateKey,
} from "@/lib/date";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { HabitFormDialog } from "@/features/habits/habit-form-dialog";
import { LogTimeDialog } from "@/features/habits/log-time-dialog";
import { HabitMatrixTable } from "@/features/habits/habit-matrix-table";
import {
  MonthlyProgressChart,
  type DailyProgressPoint,
} from "@/features/habits/monthly-progress-chart";
import { MonthlyDonut } from "@/features/habits/monthly-donut";
import {
  createHabit,
  deleteHabit,
  reorderHabits,
  setHabitArchived,
  toggleHabitCompletion,
  updateHabit,
  type HabitInput,
} from "@/features/habits/habit-service";
import {
  buildCompletedMap,
  getHabitColorMeta,
  sortHabits,
} from "@/features/habits/habit-utils";
import {
  SAMPLE_HABITS_SEED_KEY,
  addSampleHabits,
} from "@/features/habits/sample-habits";
import { toast } from "@/stores/toast-store";
import type { Habit } from "@/types";

export function HabitView() {
  const today = React.useMemo(() => new Date(), []);
  const todayKey = React.useMemo(() => toDateKey(today), [today]);

  const [viewYear, setViewYear] = React.useState(today.getFullYear());
  const [viewMonth, setViewMonth] = React.useState(today.getMonth());
  const [showArchived, setShowArchived] = React.useState(false);
  const [highlightToday, setHighlightToday] = React.useState(false);
  const [checkTodayOpen, setCheckTodayOpen] = React.useState(false);

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingHabit, setEditingHabit] = React.useState<Habit | null>(null);
  const [deletingHabit, setDeletingHabit] = React.useState<Habit | null>(null);
  const [timePrompt, setTimePrompt] = React.useState<{
    habit: Habit;
    dateKey: string;
  } | null>(null);

  const allHabits = useLiveQuery(
    () => db.habits.filter((h) => !h.deleted_at).toArray(),
    []
  );
  const allLogs = useLiveQuery(
    () => db.habit_logs.filter((l) => !l.deleted_at).toArray(),
    []
  );

  // One-time seed of 12 sample habits requested by the user
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.localStorage.getItem(SAMPLE_HABITS_SEED_KEY)) return;
    void addSampleHabits().then((count) => {
      if (count > 0) {
        toast(`Added ${count} sample habits`, {
          description: "Edit, reorder, or delete any habit anytime.",
          variant: "success",
        });
      }
    });
  }, []);

  const loading = allHabits === undefined || allLogs === undefined;

  const habits = React.useMemo(
    () =>
      sortHabits(
        (allHabits ?? []).filter((h) =>
          showArchived ? h.archived : !h.archived
        )
      ),
    [allHabits, showArchived]
  );

  const activeHabits = React.useMemo(
    () => (allHabits ?? []).filter((h) => !h.archived),
    [allHabits]
  );
  const archivedCount = React.useMemo(
    () => (allHabits ?? []).filter((h) => h.archived).length,
    [allHabits]
  );

  const completedMap = React.useMemo(
    () => buildCompletedMap(allLogs ?? []),
    [allLogs]
  );

  const hoursMap = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const log of allLogs ?? []) {
      if (!log.deleted_at && log.completed && log.hours_spent && log.hours_spent > 0) {
        map.set(`${log.habit_id}:${log.date}`, log.hours_spent);
      }
    }
    return map;
  }, [allLogs]);

  const monthDays = React.useMemo(
    () => getMonthDays(viewYear, viewMonth),
    [viewYear, viewMonth]
  );
  const monthName = getMonthName(viewMonth);

  // Real daily & monthly stats computed from IndexedDB
  const stats = React.useMemo(() => {
    let totalCompleted = 0;
    let totalScheduled = 0;

    const points: DailyProgressPoint[] = monthDays.map((day) => {
      let scheduled = 0;
      let completed = 0;
      for (const h of activeHabits) {
        if (isHabitScheduledOn(h.schedule_type, h.schedule_days, day.dateKey)) {
          scheduled++;
          if (completedMap.get(h.id)?.has(day.dateKey)) completed++;
        }
      }
      totalScheduled += scheduled;
      totalCompleted += completed;
      return {
        day: day.day,
        dateKey: day.dateKey,
        label: formatShortDate(day.dateKey),
        percent: scheduled > 0 ? Math.round((completed / scheduled) * 100) : 0,
        completed,
        scheduled,
      };
    });

    const monthlyPercent =
      totalScheduled > 0 ? Math.round((totalCompleted / totalScheduled) * 100) : 0;

    return {
      points,
      totalCompleted,
      totalScheduled,
      left: Math.max(0, totalScheduled - totalCompleted),
      monthlyPercent,
    };
  }, [monthDays, activeHabits, completedMap]);

  const scheduledTodayHabits = React.useMemo(
    () =>
      activeHabits.filter((h) =>
        isHabitScheduledOn(h.schedule_type, h.schedule_days, todayKey)
      ),
    [activeHabits, todayKey]
  );

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1, 12, 0, 0);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const jumpToCurrentMonth = () => {
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    setHighlightToday(true);
    setTimeout(() => setHighlightToday(false), 1800);
  };

  const handleSave = async (input: HabitInput) => {
    if (editingHabit) {
      await updateHabit(editingHabit.id, input);
      toast("Habit updated", { variant: "success" });
    } else {
      await createHabit(input);
      toast("Habit created", { description: input.title, variant: "success" });
    }
    setEditingHabit(null);
  };

  const handleToggle = async (habit: Habit, dateKey: string) => {
    const isCompleted = completedMap.get(habit.id)?.has(dateKey) ?? false;
    // Prompt for time spent only when checking OFF a habit that has target_hours
    if (!isCompleted && habit.target_hours && habit.target_hours > 0) {
      setTimePrompt({ habit, dateKey });
      return;
    }
    await toggleHabitCompletion(habit.id, dateKey);
  };

  return (
    <div className="space-y-5">
      {/* Top control strip (Month switcher + status + Add Habit) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="eos-inset inline-flex items-center gap-1 rounded-full p-1">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => shiftMonth(-1)}
              className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[126px] text-center text-xs font-semibold text-foreground">
              {monthName} {viewYear}
            </span>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => shiftMonth(1)}
              className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="rounded-full"
            onClick={jumpToCurrentMonth}
          >
            Today
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <span className="eos-inset hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-medium text-muted-foreground sm:inline-flex">
            <span className="h-1.5 w-1.5 rounded-full bg-aurora-emerald" />
            Local · Saved
          </span>
          {archivedCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              className="rounded-full"
              onClick={() => setShowArchived((v) => !v)}
            >
              <Archive className="h-3.5 w-3.5" />
              {showArchived ? "Active" : `Archived (${archivedCount})`}
            </Button>
          )}
          <Button
            size="sm"
            className="rounded-full"
            onClick={() => {
              setEditingHabit(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add Habit
          </Button>
        </div>
      </div>

      {/* Top 3-card row matching the template */}
      <div className="grid gap-4 lg:grid-cols-[240px_1fr_230px]">
        {/* Left Summary Card */}
        <div className="eos-surface flex flex-col justify-between rounded-2xl p-5">
          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-brand-soft text-primary shadow-[0_0_16px_rgba(34,211,238,0.18)]">
                <CalendarDays className="h-4.5 w-4.5" />
              </div>
              <div className="min-w-0 leading-tight">
                <h1 className="text-lg font-semibold tracking-tight text-foreground">
                  Habit Tracker
                </h1>
                <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  {monthName}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <span className="eos-btn-primary inline-flex items-center rounded-full px-3 py-1 text-[11px] font-semibold">
                {activeHabits.length} {activeHabits.length === 1 ? "habit" : "habits"}
              </span>
              <span className="eos-inset rounded-full px-3 py-1 text-[11px] font-medium text-muted-foreground">
                {viewYear}
              </span>
            </div>
          </div>

          <div className="mt-6 flex items-end justify-between gap-2 pt-3 border-t border-border/60">
            <div className="leading-tight">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Logged
              </p>
              <p className="mt-1 text-base font-semibold tabular-nums text-foreground">
                {stats.totalCompleted} / {stats.totalScheduled}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="rounded-full text-xs"
              onClick={() => {
                jumpToCurrentMonth();
                setCheckTodayOpen(true);
              }}
            >
              <Check className="h-3.5 w-3.5 text-primary" />
              Check Today
            </Button>
          </div>
        </div>

        {/* Center Daily Progress Line Chart */}
        <MonthlyProgressChart
          points={stats.points}
          avgPercent={stats.monthlyPercent}
        />

        {/* Right Monthly Progress Donut */}
        <MonthlyDonut
          percent={stats.monthlyPercent}
          completed={stats.totalCompleted}
          left={stats.left}
        />
      </div>

      {/* Main Monthly Matrix Table */}
      {loading ? (
        <div className="eos-surface h-72 animate-pulse rounded-2xl" />
      ) : habits.length === 0 ? (
        <EmptyState
          icon={<CheckCircle2 className="h-5 w-5" />}
          title={showArchived ? "No archived habits" : "No habits yet"}
          description={
            showArchived
              ? "Archived habits appear here when you pause them."
              : "Add your first habit to populate the monthly Week 1–5 tracking grid."
          }
          action={
            !showArchived && (
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button
                  size="sm"
                  className="rounded-full"
                  onClick={() => {
                    setEditingHabit(null);
                    setFormOpen(true);
                  }}
                >
                  <Plus className="h-4 w-4" />
                  Add Habit
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-full"
                  onClick={async () => {
                    const count = await addSampleHabits();
                    toast(
                      count > 0
                        ? `Added ${count} sample habits`
                        : "Sample habits already added",
                      { variant: "success" }
                    );
                  }}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Load 12 samples
                </Button>
              </div>
            )
          }
        />
      ) : (
        <HabitMatrixTable
          habits={habits}
          monthDays={monthDays}
          completedMap={completedMap}
          hoursMap={hoursMap}
          todayKey={todayKey}
          highlightToday={highlightToday}
          onToggle={handleToggle}
          onAddHabit={
            !showArchived
              ? () => {
                  setEditingHabit(null);
                  setFormOpen(true);
                }
              : undefined
          }
          onReorder={async (orderedIds) => {
            await reorderHabits(orderedIds);
          }}
          onEdit={(habit) => {
            setEditingHabit(habit);
            setFormOpen(true);
          }}
          onArchiveToggle={async (habit) => {
            await setHabitArchived(habit.id, !habit.archived);
            toast(habit.archived ? "Habit restored" : "Habit archived", {
              description: habit.title,
            });
          }}
          onDelete={(habit) => setDeletingHabit(habit)}
        />
      )}

      {/* Quick Check Today Dialog */}
      <Dialog open={checkTodayOpen} onOpenChange={setCheckTodayOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Today&apos;s Habits</DialogTitle>
            <DialogDescription>
              {formatShortDate(todayKey)} · Check off today&apos;s scheduled routines.
            </DialogDescription>
          </DialogHeader>
          {scheduledTodayHabits.length === 0 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">
              No habits scheduled for today yet.
            </p>
          ) : (
            <ul className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
              {scheduledTodayHabits.map((habit) => {
                const done = completedMap.get(habit.id)?.has(todayKey) ?? false;
                const colorMeta = getHabitColorMeta(habit.color);
                return (
                  <li key={habit.id}>
                    <button
                      type="button"
                      onClick={() => handleToggle(habit, todayKey)}
                      className="eos-inset flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left transition-colors hover:border-primary/35"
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
                      <span className={cn("h-2 w-2 rounded-full", colorMeta.swatch)} />
                      <span
                        className={cn(
                          "text-sm font-medium text-foreground",
                          done && "line-through opacity-65"
                        )}
                      >
                        {habit.title}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </DialogContent>
      </Dialog>

      <LogTimeDialog
        open={timePrompt !== null}
        onOpenChange={(open) => {
          if (!open) setTimePrompt(null);
        }}
        habit={timePrompt?.habit ?? null}
        dateKey={timePrompt?.dateKey ?? todayKey}
        onConfirm={async (hoursSpent) => {
          if (!timePrompt) return;
          await toggleHabitCompletion(
            timePrompt.habit.id,
            timePrompt.dateKey,
            hoursSpent
          );
          toast("Habit logged", {
            description: `${timePrompt.habit.title} · ${hoursSpent}h`,
            variant: "success",
          });
          setTimePrompt(null);
        }}
      />

      <HabitFormDialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditingHabit(null);
        }}
        editing={editingHabit}
        onSave={handleSave}
      />

      <ConfirmDialog
        open={deletingHabit !== null}
        onOpenChange={(open) => {
          if (!open) setDeletingHabit(null);
        }}
        title="Delete habit?"
        description={
          deletingHabit
            ? `This will remove "${deletingHabit.title}" and its completion history from this device.`
            : ""
        }
        confirmLabel="Delete habit"
        onConfirm={async () => {
          if (!deletingHabit) return;
          await deleteHabit(deletingHabit.id);
          toast("Habit deleted", { description: deletingHabit.title });
          setDeletingHabit(null);
        }}
      />
    </div>
  );
}
