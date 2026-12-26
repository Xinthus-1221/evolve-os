import { addDays, getLastNDates, isHabitScheduledOn, toDateKey } from "@/lib/date";
import type { Habit, HabitColor, HabitLog } from "@/types";

export interface HabitColorMeta {
  value: HabitColor;
  label: string;
  swatch: string;
  soft: string;
  text: string;
  ring: string;
}

export const HABIT_COLORS: HabitColorMeta[] = [
  {
    value: "emerald",
    label: "Emerald",
    swatch: "bg-emerald-600 dark:bg-aurora-emerald",
    soft: "bg-aurora-emerald/18 dark:bg-aurora-emerald/15",
    text: "text-emerald-700 dark:text-aurora-emerald",
    ring: "ring-emerald-600/45 dark:ring-aurora-emerald/50",
  },
  {
    value: "cyan",
    label: "Cyan",
    swatch: "bg-cyan-600 dark:bg-aurora-cyan",
    soft: "bg-aurora-cyan/20 dark:bg-aurora-cyan/15",
    text: "text-cyan-700 dark:text-aurora-cyan",
    ring: "ring-cyan-600/45 dark:ring-aurora-cyan/50",
  },
  {
    value: "violet",
    label: "Violet",
    swatch: "bg-violet-600 dark:bg-aurora-violet",
    soft: "bg-aurora-violet/20 dark:bg-aurora-violet/15",
    text: "text-violet-700 dark:text-aurora-violet",
    ring: "ring-violet-600/45 dark:ring-aurora-violet/50",
  },
  {
    value: "amber",
    label: "Amber",
    swatch: "bg-amber-500 dark:bg-amber-400",
    soft: "bg-amber-400/20 dark:bg-amber-400/15",
    text: "text-amber-700 dark:text-amber-300",
    ring: "ring-amber-500/45 dark:ring-amber-400/50",
  },
  {
    value: "rose",
    label: "Rose",
    swatch: "bg-rose-500 dark:bg-rose-400",
    soft: "bg-rose-400/20 dark:bg-rose-400/15",
    text: "text-rose-700 dark:text-rose-300",
    ring: "ring-rose-500/45 dark:ring-rose-400/50",
  },
  {
    value: "blue",
    label: "Blue",
    swatch: "bg-sky-600 dark:bg-sky-400",
    soft: "bg-sky-400/20 dark:bg-sky-400/15",
    text: "text-sky-700 dark:text-sky-300",
    ring: "ring-sky-600/45 dark:ring-sky-400/50",
  },
];

export function getHabitColorMeta(color: HabitColor): HabitColorMeta {
  return HABIT_COLORS.find((c) => c.value === color) ?? HABIT_COLORS[0];
}

export function sortHabits(habits: Habit[]): Habit[] {
  return [...habits].sort((a, b) => {
    const orderA = a.sort_order ?? Number.MAX_SAFE_INTEGER;
    const orderB = b.sort_order ?? Number.MAX_SAFE_INTEGER;
    if (orderA !== orderB) return orderA - orderB;
    return a.created_at.localeCompare(b.created_at);
  });
}

export function formatHours(hours: number | null | undefined): string | null {
  if (hours === null || hours === undefined || hours <= 0) return null;
  return Number.isInteger(hours) ? `${hours}h` : `${Number(hours.toFixed(2))}h`;
}

export interface HabitStats {
  currentStreak: number;
  bestStreak: number;
  weeklyCompleted: number;
  weeklyScheduled: number;
  weeklyRate: number;
  overallRate: number;
  totalCompleted: number;
}

export function calculateHabitStats(
  habit: Habit,
  completedDates: Set<string>,
  referenceDate: string = toDateKey()
): HabitStats {
  const createdDate = toDateKey(new Date(habit.created_at));

  // Current streak: walk backward from referenceDate.
  // If today is scheduled and not yet completed, don't break streak until yesterday is checked.
  let currentStreak = 0;
  let cursor = referenceDate;
  const startKey = completedDates.has(referenceDate)
    ? referenceDate
    : addDays(referenceDate, -1);

  cursor = startKey;
  for (let i = 0; i < 366; i++) {
    if (isHabitScheduledOn(habit.schedule_type, habit.schedule_days, cursor)) {
      if (completedDates.has(cursor)) {
        currentStreak++;
      } else {
        break;
      }
    }
    cursor = addDays(cursor, -1);
    if (cursor < addDays(createdDate, -365)) break;
  }

  // Best streak over the last 365 days (or from earliest log / created date)
  let bestStreak = 0;
  let running = 0;
  const allDates = getLastNDates(365, referenceDate);
  const earliest =
    completedDates.size > 0
      ? Array.from(completedDates).sort()[0]
      : createdDate;
  const scanStart = earliest < allDates[0] ? allDates[0] : earliest;

  for (const d of allDates) {
    if (d < scanStart) continue;
    if (!isHabitScheduledOn(habit.schedule_type, habit.schedule_days, d)) {
      continue;
    }
    if (completedDates.has(d)) {
      running++;
      if (running > bestStreak) bestStreak = running;
    } else {
      running = 0;
    }
  }

  // Weekly stats (last 7 days ending referenceDate)
  const weekDates = getLastNDates(7, referenceDate);
  let weeklyScheduled = 0;
  let weeklyCompleted = 0;
  for (const d of weekDates) {
    if (isHabitScheduledOn(habit.schedule_type, habit.schedule_days, d)) {
      weeklyScheduled++;
      if (completedDates.has(d)) weeklyCompleted++;
    }
  }
  const weeklyRate =
    weeklyScheduled > 0 ? Math.round((weeklyCompleted / weeklyScheduled) * 100) : 0;

  // Overall rate since creation (capped at last 90 days for responsiveness)
  const overallDays = getLastNDates(90, referenceDate).filter((d) => d >= createdDate);
  let overallScheduled = 0;
  let overallCompleted = 0;
  for (const d of overallDays) {
    if (isHabitScheduledOn(habit.schedule_type, habit.schedule_days, d)) {
      overallScheduled++;
      if (completedDates.has(d)) overallCompleted++;
    }
  }
  const overallRate =
    overallScheduled > 0
      ? Math.round((overallCompleted / overallScheduled) * 100)
      : 0;

  return {
    currentStreak,
    bestStreak: Math.max(bestStreak, currentStreak),
    weeklyCompleted,
    weeklyScheduled,
    weeklyRate,
    overallRate,
    totalCompleted: completedDates.size,
  };
}

export function buildCompletedMap(logs: HabitLog[]): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  for (const log of logs) {
    if (log.deleted_at || !log.completed) continue;
    let set = map.get(log.habit_id);
    if (!set) {
      set = new Set<string>();
      map.set(log.habit_id, set);
    }
    set.add(log.date);
  }
  return map;
}
