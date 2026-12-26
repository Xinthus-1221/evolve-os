import { fromDateKey, toDateKey } from "@/lib/date";
import type { Goal, GoalMilestone, GoalPriority, Task } from "@/types";

export const GOAL_CATEGORIES = [
  "Personal",
  "Career",
  "Education",
  "Health",
  "Finance",
  "Other",
] as const;

export const GOAL_PRIORITIES: {
  value: GoalPriority;
  label: string;
  rank: number;
  badge: string;
}[] = [
  {
    value: "high",
    label: "High",
    rank: 0,
    badge: "border-rose-500/35 bg-rose-500/12 text-rose-600 dark:text-rose-300",
  },
  {
    value: "medium",
    label: "Medium",
    rank: 1,
    badge: "border-amber-500/35 bg-amber-500/12 text-amber-600 dark:text-amber-300",
  },
  {
    value: "low",
    label: "Low",
    rank: 2,
    badge: "border-sky-500/35 bg-sky-500/12 text-sky-600 dark:text-sky-300",
  },
];

export function getPriorityMeta(priority: GoalPriority = "medium") {
  return GOAL_PRIORITIES.find((p) => p.value === priority) ?? GOAL_PRIORITIES[1];
}

export interface ProgressBreakdown {
  progress: number;
  source: "milestones" | "tasks" | "manual";
  label: string;
}

/**
 * Consistent, non-double-counting progress calculation:
 * 1. If milestones exist, progress = completed milestones / total milestones.
 * 2. Else if linked tasks exist, progress = completed linked tasks / total linked tasks.
 * 3. Else fallback to manual progress slider (0–100).
 */
export function calculateGoalProgress(
  milestones: GoalMilestone[],
  linkedTasks: Pick<Task, "completed">[],
  manualProgress: number
): ProgressBreakdown {
  if (milestones.length > 0) {
    const done = milestones.filter((m) => m.completed).length;
    return {
      progress: Math.round((done / milestones.length) * 100),
      source: "milestones",
      label: `Based on ${done}/${milestones.length} milestones`,
    };
  }

  if (linkedTasks.length > 0) {
    const done = linkedTasks.filter((t) => t.completed).length;
    return {
      progress: Math.round((done / linkedTasks.length) * 100),
      source: "tasks",
      label: `Based on ${done}/${linkedTasks.length} linked tasks`,
    };
  }

  return {
    progress: Math.max(0, Math.min(100, Math.round(manualProgress))),
    source: "manual",
    label: "Manual progress",
  };
}

export function getDaysRemaining(
  targetDate: string | null | undefined,
  todayKey: string = toDateKey()
): number | null {
  if (!targetDate) return null;
  const target = fromDateKey(targetDate).getTime();
  const today = fromDateKey(todayKey).getTime();
  return Math.round((target - today) / 86_400_000);
}

export function formatDaysRemaining(days: number | null): string {
  if (days === null) return "No deadline";
  if (days < 0) return `${Math.abs(days)}d overdue`;
  if (days === 0) return "Due today";
  if (days === 1) return "1 day left";
  return `${days} days left`;
}

export function isGoalDueSoon(goal: Goal, todayKey: string = toDateKey()): boolean {
  if (goal.status !== "active" || !goal.target_date) return false;
  const days = getDaysRemaining(goal.target_date, todayKey);
  return days !== null && days <= 7;
}
