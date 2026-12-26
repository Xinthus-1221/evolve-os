import Dexie, { type Table } from "dexie";
import type {
  Goal,
  Habit,
  HabitCategory,
  HabitLog,
  JournalEntry,
  Profile,
  SyncQueueItem,
  Task,
} from "@/types";

export const LOCAL_PROFILE_ID = "local-profile";

export const DEFAULT_HABIT_CATEGORIES: Omit<HabitCategory, "created_at">[] = [
  { id: "cat-health", name: "Health", color: "emerald", is_default: true },
  { id: "cat-lifestyle", name: "Lifestyle", color: "cyan", is_default: true },
  { id: "cat-learning", name: "Learning", color: "blue", is_default: true },
  { id: "cat-mindfulness", name: "Mindfulness", color: "violet", is_default: true },
  { id: "cat-work", name: "Work", color: "amber", is_default: true },
  { id: "cat-personal", name: "Personal", color: "rose", is_default: true },
];

class EvolveDB extends Dexie {
  profiles!: Table<Profile, string>;
  habits!: Table<Habit, string>;
  habit_categories!: Table<HabitCategory, string>;
  habit_logs!: Table<HabitLog, string>;
  journal_entries!: Table<JournalEntry, string>;
  goals!: Table<Goal, string>;
  tasks!: Table<Task, string>;
  sync_queue!: Table<SyncQueueItem, string>;

  constructor() {
    super("evolve-os-db");
    this.version(1).stores({
      profiles: "id, updated_at, sync_status",
      habits: "id, archived, deleted_at, updated_at, sync_status",
      habit_logs: "id, &[habit_id+date], habit_id, date, deleted_at, sync_status",
      journal_entries: "id, date, mood, deleted_at, updated_at, sync_status",
      goals: "id, status, category, deleted_at, updated_at, sync_status",
      tasks: "id, due_date, completed, goal_id, priority, deleted_at, sync_status",
      sync_queue: "id, table, record_id, queued_at",
    });
    this.version(2)
      .stores({
        profiles: "id, updated_at, sync_status",
        habits: "id, category, archived, deleted_at, updated_at, sync_status",
        habit_categories: "id, name, color",
        habit_logs: "id, &[habit_id+date], habit_id, date, deleted_at, sync_status",
        journal_entries: "id, date, mood, deleted_at, updated_at, sync_status",
        goals: "id, status, category, deleted_at, updated_at, sync_status",
        tasks: "id, due_date, completed, goal_id, priority, deleted_at, sync_status",
        sync_queue: "id, table, record_id, queued_at",
      })
      .upgrade((tx) => {
        return tx
          .table("habits")
          .toCollection()
          .modify((habit: Partial<Habit>) => {
            if (!habit.category) habit.category = "Health";
            if (habit.target_hours === undefined) habit.target_hours = null;
          });
      });
  }
}

export const db = new EvolveDB();

export async function ensureDefaultCategories(): Promise<void> {
  const existing = await db.habit_categories.toArray();
  const existingIds = new Set(existing.map((c) => c.id));
  const ts = nowIso();
  const missing = DEFAULT_HABIT_CATEGORIES.filter((c) => !existingIds.has(c.id)).map(
    (c) => ({ ...c, created_at: ts })
  );
  if (missing.length > 0) {
    await db.habit_categories.bulkPut(missing);
  }
}

export function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function nowIso(): string {
  return new Date().toISOString();
}

export async function enqueueSync(
  table: SyncQueueItem["table"],
  record_id: string,
  operation: SyncQueueItem["operation"]
): Promise<void> {
  await db.sync_queue.put({
    id: `${table}:${record_id}`,
    table,
    record_id,
    operation,
    queued_at: nowIso(),
  });
}

export async function ensureLocalProfile(): Promise<Profile> {
  const existing = await db.profiles.get(LOCAL_PROFILE_ID);
  if (existing) return existing;

  const ts = nowIso();
  const profile: Profile = {
    id: LOCAL_PROFILE_ID,
    user_id: null,
    display_name: "Local Workspace",
    daily_focus: "",
    daily_focus_date: null,
    theme_preference: "system",
    created_at: ts,
    updated_at: ts,
    deleted_at: null,
    sync_status: "pending",
  };
  await db.profiles.put(profile);
  return profile;
}
