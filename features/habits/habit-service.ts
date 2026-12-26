import { createId, db, enqueueSync, nowIso } from "@/lib/db";
import type { Habit, HabitCategory, HabitColor, Weekday } from "@/types";

export interface HabitInput {
  title: string;
  description: string;
  color: HabitColor;
  category: string;
  target_hours: number | null;
  schedule_type: "daily" | "custom";
  schedule_days: Weekday[];
}

export async function createHabitCategory(
  name: string,
  color: HabitColor
): Promise<HabitCategory> {
  const cleanName = name.trim();
  const existing = await db.habit_categories
    .filter((c) => c.name.toLowerCase() === cleanName.toLowerCase())
    .first();
  if (existing) return existing;

  const category: HabitCategory = {
    id: createId(),
    name: cleanName,
    color,
    is_default: false,
    created_at: nowIso(),
  };
  await db.habit_categories.add(category);
  return category;
}

export class DuplicateHabitError extends Error {
  constructor(title: string) {
    super(`A habit named "${title.trim()}" already exists.`);
    this.name = "DuplicateHabitError";
  }
}

async function assertUniqueHabitTitle(
  title: string,
  excludeId?: string
): Promise<void> {
  const normalized = title.trim().toLowerCase();
  const duplicate = await db.habits
    .filter(
      (h) =>
        !h.deleted_at &&
        h.id !== excludeId &&
        h.title.trim().toLowerCase() === normalized
    )
    .first();

  if (duplicate) {
    throw new DuplicateHabitError(title);
  }
}

export async function createHabit(input: HabitInput): Promise<Habit> {
  await assertUniqueHabitTitle(input.title);
  const ts = nowIso();
  const existing = await db.habits.filter((h) => !h.deleted_at).toArray();
  const maxOrder = existing.reduce(
    (max, h, idx) => Math.max(max, h.sort_order ?? idx),
    -1
  );
  const habit: Habit = {
    id: createId(),
    user_id: null,
    title: input.title.trim(),
    description: input.description.trim(),
    color: input.color,
    category: input.category.trim() || "Health",
    target_hours:
      input.target_hours !== null && input.target_hours > 0
        ? input.target_hours
        : null,
    schedule_type: input.schedule_type,
    schedule_days:
      input.schedule_type === "daily"
        ? [0, 1, 2, 3, 4, 5, 6]
        : input.schedule_days,
    sort_order: maxOrder + 1,
    archived: false,
    created_at: ts,
    updated_at: ts,
    deleted_at: null,
    sync_status: "pending",
  };
  await db.habits.add(habit);
  await enqueueSync("habits", habit.id, "upsert");
  return habit;
}

export async function reorderHabits(orderedIds: string[]): Promise<void> {
  const ts = nowIso();
  await db.transaction("rw", db.habits, db.sync_queue, async () => {
    for (let index = 0; index < orderedIds.length; index++) {
      const id = orderedIds[index];
      await db.habits.update(id, {
        sort_order: index,
        updated_at: ts,
        sync_status: "pending",
      });
      await enqueueSync("habits", id, "upsert");
    }
  });
}

export async function updateHabit(id: string, input: HabitInput): Promise<void> {
  await assertUniqueHabitTitle(input.title, id);
  const ts = nowIso();
  await db.habits.update(id, {
    title: input.title.trim(),
    description: input.description.trim(),
    color: input.color,
    category: input.category.trim() || "Health",
    target_hours:
      input.target_hours !== null && input.target_hours > 0
        ? input.target_hours
        : null,
    schedule_type: input.schedule_type,
    schedule_days:
      input.schedule_type === "daily"
        ? [0, 1, 2, 3, 4, 5, 6]
        : input.schedule_days,
    updated_at: ts,
    sync_status: "pending",
  });
  await enqueueSync("habits", id, "upsert");
}

export async function setHabitArchived(
  id: string,
  archived: boolean
): Promise<void> {
  await db.habits.update(id, {
    archived,
    updated_at: nowIso(),
    sync_status: "pending",
  });
  await enqueueSync("habits", id, "upsert");
}

export async function deleteHabit(id: string): Promise<void> {
  const ts = nowIso();
  await db.transaction("rw", db.habits, db.habit_logs, db.sync_queue, async () => {
    await db.habits.update(id, {
      deleted_at: ts,
      updated_at: ts,
      sync_status: "pending",
    });
    await enqueueSync("habits", id, "delete");

    const logs = await db.habit_logs.where("habit_id").equals(id).toArray();
    for (const log of logs) {
      if (!log.deleted_at) {
        await db.habit_logs.update(log.id, {
          deleted_at: ts,
          updated_at: ts,
          sync_status: "pending",
        });
        await enqueueSync("habit_logs", log.id, "delete");
      }
    }
  });
}

/**
 * Toggles completion for a (habit_id, date) pair.
 * Uses the unique compound index &[habit_id+date] to guarantee zero duplicates.
 */
export async function toggleHabitCompletion(
  habitId: string,
  dateKey: string,
  hoursSpent?: number | null
): Promise<boolean> {
  const ts = nowIso();
  return db.transaction("rw", db.habit_logs, db.sync_queue, async () => {
    const existing = await db.habit_logs
      .where("[habit_id+date]")
      .equals([habitId, dateKey])
      .first();

    if (existing) {
      const nextCompleted =
        hoursSpent !== undefined ? true : existing.deleted_at ? true : !existing.completed;
      await db.habit_logs.update(existing.id, {
        completed: nextCompleted,
        hours_spent: nextCompleted
          ? hoursSpent !== undefined
            ? hoursSpent
            : existing.hours_spent ?? null
          : null,
        deleted_at: null,
        updated_at: ts,
        sync_status: "pending",
      });
      await enqueueSync("habit_logs", existing.id, "upsert");
      return nextCompleted;
    }

    const log = {
      id: createId(),
      user_id: null,
      habit_id: habitId,
      date: dateKey,
      completed: true,
      hours_spent: hoursSpent ?? null,
      note: "",
      created_at: ts,
      updated_at: ts,
      deleted_at: null,
      sync_status: "pending" as const,
    };
    await db.habit_logs.add(log);
    await enqueueSync("habit_logs", log.id, "upsert");
    return true;
  });
}
