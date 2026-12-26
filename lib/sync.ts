import { db, LOCAL_PROFILE_ID, nowIso } from "@/lib/db";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type {
  Goal,
  Habit,
  HabitLog,
  JournalEntry,
  Profile,
  SyncQueueItem,
  Task,
} from "@/types";

const LAST_SYNC_KEY = "evolve-os-last-sync";

export interface SyncResult {
  ok: boolean;
  pushed: number;
  pulled: number;
  error?: string;
}

export function getLastSyncTimestamp(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(LAST_SYNC_KEY);
}

function setLastSyncTimestamp(ts: string) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(LAST_SYNC_KEY, ts);
}

function toRemoteHabit(h: Habit, userId: string) {
  return {
    id: h.id,
    user_id: userId,
    title: h.title,
    description: h.description,
    color: h.color,
    category: h.category || "Health",
    target_hours: h.target_hours ?? null,
    schedule_type: h.schedule_type,
    schedule_days: h.schedule_days,
    sort_order: h.sort_order ?? 0,
    archived: h.archived,
    created_at: h.created_at,
    updated_at: h.updated_at,
    deleted_at: h.deleted_at,
  };
}

function toRemoteHabitLog(l: HabitLog, userId: string) {
  return {
    id: l.id,
    user_id: userId,
    habit_id: l.habit_id,
    date: l.date,
    completed: l.completed,
    hours_spent: l.hours_spent ?? null,
    note: l.note,
    created_at: l.created_at,
    updated_at: l.updated_at,
    deleted_at: l.deleted_at,
  };
}

function toRemoteJournal(j: JournalEntry, userId: string) {
  return {
    id: j.id,
    user_id: userId,
    title: j.title,
    content: j.content,
    mood: j.mood,
    date: j.date,
    template: j.template,
    tags: j.tags ?? [],
    favorite: Boolean(j.favorite),
    pinned: Boolean(j.pinned),
    created_at: j.created_at,
    updated_at: j.updated_at,
    deleted_at: j.deleted_at,
  };
}

function toRemoteGoal(g: Goal, userId: string) {
  return {
    id: g.id,
    user_id: userId,
    title: g.title,
    description: g.description,
    category: g.category,
    priority: g.priority ?? "medium",
    start_date: g.start_date ?? null,
    target_date: g.target_date,
    success_criteria: g.success_criteria ?? "",
    reminder_frequency: g.reminder_frequency ?? "none",
    status: g.status,
    progress: g.progress,
    milestones: g.milestones ?? [],
    check_ins: g.check_ins ?? [],
    created_at: g.created_at,
    updated_at: g.updated_at,
    deleted_at: g.deleted_at,
  };
}

function toRemoteTask(t: Task, userId: string) {
  return {
    id: t.id,
    user_id: userId,
    title: t.title,
    description: t.description ?? "",
    notes: t.notes,
    due_date: t.due_date,
    start_time: t.start_time ?? null,
    end_time: t.end_time ?? null,
    estimated_minutes: t.estimated_minutes ?? null,
    actual_minutes: t.actual_minutes ?? 0,
    priority: t.priority,
    category: t.category ?? "Personal",
    status: t.status ?? (t.completed ? "completed" : "pending"),
    subtasks: t.subtasks ?? [],
    recurrence: t.recurrence ?? "none",
    reminder_time: t.reminder_time ?? null,
    sort_order: t.sort_order ?? 0,
    focus_sessions: t.focus_sessions ?? [],
    completed: t.completed,
    completed_at: t.completed_at,
    goal_id: t.goal_id,
    milestone_id: t.milestone_id ?? null,
    created_at: t.created_at,
    updated_at: t.updated_at,
    deleted_at: t.deleted_at,
  };
}

async function upsertLocalLatest<T extends { id: string; updated_at: string }>(
  localTable: {
    get: (id: string) => Promise<T | undefined>;
    put: (record: T) => Promise<unknown>;
  },
  incoming: T
): Promise<boolean> {
  const existing = await localTable.get(incoming.id);
  if (!existing || incoming.updated_at >= existing.updated_at) {
    await localTable.put(incoming);
    return true;
  }
  return false;
}

/**
 * Pushes all queued local mutations to Supabase for the signed-in user.
 */
async function pushQueue(userId: string): Promise<number> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return 0;

  const queue = await db.sync_queue.orderBy("queued_at").toArray();
  let pushed = 0;

  for (const item of queue as SyncQueueItem[]) {
    let payload: Record<string, unknown> | null = null;
    if (item.table === "profiles") {
      const p = await db.profiles.get(LOCAL_PROFILE_ID);
      if (p) {
        payload = {
          id: userId,
          display_name: p.display_name,
          daily_focus: p.daily_focus,
          daily_focus_date: p.daily_focus_date,
          theme_preference: p.theme_preference,
          updated_at: p.updated_at,
        };
      }
    } else if (item.table === "habits") {
      const r = await db.habits.get(item.record_id);
      if (r) payload = toRemoteHabit(r, userId);
    } else if (item.table === "habit_logs") {
      const r = await db.habit_logs.get(item.record_id);
      if (r) payload = toRemoteHabitLog(r, userId);
    } else if (item.table === "journal_entries") {
      const r = await db.journal_entries.get(item.record_id);
      if (r) payload = toRemoteJournal(r, userId);
    } else if (item.table === "goals") {
      const r = await db.goals.get(item.record_id);
      if (r) payload = toRemoteGoal(r, userId);
    } else if (item.table === "tasks") {
      const r = await db.tasks.get(item.record_id);
      if (r) payload = toRemoteTask(r, userId);
    }

    if (!payload) {
      await db.sync_queue.delete(item.id);
      continue;
    }

    const { error } = await supabase.from(item.table).upsert(payload);
    if (error) {
      throw new Error(`Sync failed on ${item.table}: ${error.message}`);
    }

    if (item.table !== "profiles") {
      await db.table(item.table).update(item.record_id, {
        user_id: userId,
        sync_status: "synced",
      });
    }
    await db.sync_queue.delete(item.id);
    pushed++;
  }

  return pushed;
}

/**
 * Pulls remote rows updated since last sync using latest-write-wins merge.
 */
async function pullRemote(userId: string): Promise<number> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return 0;

  const since = getLastSyncTimestamp();
  let pulled = 0;

  const fetchTable = async <T,>(tableName: string): Promise<T[]> => {
    let query = supabase.from(tableName).select("*").eq("user_id", userId);
    if (since) query = query.gt("updated_at", since);
    const { data, error } = await query;
    if (error) throw new Error(`Pull failed on ${tableName}: ${error.message}`);
    return (data ?? []) as T[];
  };

  const remoteHabits = await fetchTable<Habit>("habits");
  for (const h of remoteHabits) {
    const updated = await upsertLocalLatest(db.habits, {
      ...h,
      sync_status: "synced",
    });
    if (updated) pulled++;
  }

  const remoteLogs = await fetchTable<HabitLog>("habit_logs");
  for (const l of remoteLogs) {
    const updated = await upsertLocalLatest(db.habit_logs, {
      ...l,
      sync_status: "synced",
    });
    if (updated) pulled++;
  }

  const remoteJournal = await fetchTable<JournalEntry>("journal_entries");
  for (const j of remoteJournal) {
    const existing = await db.journal_entries.get(j.id);
    const updated = await upsertLocalLatest(db.journal_entries, {
      ...j,
      attachments: existing?.attachments ?? [],
      sync_status: "synced",
    });
    if (updated) pulled++;
  }

  const remoteGoals = await fetchTable<Goal>("goals");
  for (const g of remoteGoals) {
    const updated = await upsertLocalLatest(db.goals, {
      ...g,
      sync_status: "synced",
    });
    if (updated) pulled++;
  }

  const remoteTasks = await fetchTable<Task>("tasks");
  for (const t of remoteTasks) {
    const updated = await upsertLocalLatest(db.tasks, {
      ...t,
      sync_status: "synced",
    });
    if (updated) pulled++;
  }

  const { data: remoteProfile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  if (remoteProfile) {
    const p = remoteProfile as Partial<Profile>;
    const localProfile = await db.profiles.get(LOCAL_PROFILE_ID);
    if (
      localProfile &&
      p.updated_at &&
      p.updated_at > localProfile.updated_at
    ) {
      await db.profiles.update(LOCAL_PROFILE_ID, {
        display_name: p.display_name ?? localProfile.display_name,
        daily_focus: p.daily_focus ?? localProfile.daily_focus,
        daily_focus_date: p.daily_focus_date ?? localProfile.daily_focus_date,
        theme_preference: p.theme_preference ?? localProfile.theme_preference,
        user_id: userId,
        updated_at: p.updated_at,
        sync_status: "synced",
      });
      pulled++;
    }
  }

  return pulled;
}

/**
 * Queues all local-only records (user_id === null) for migration into
 * the signed-in Supabase account without losing any local data.
 */
export async function migrateLocalDataToAccount(
  userId: string
): Promise<SyncResult> {
  const ts = nowIso();
  const tables: SyncQueueItem["table"][] = [
    "habits",
    "habit_logs",
    "journal_entries",
    "goals",
    "tasks",
  ];

  await db.transaction(
    "rw",
    [
      db.habits,
      db.habit_logs,
      db.journal_entries,
      db.goals,
      db.tasks,
      db.sync_queue,
    ],
    async () => {
    for (const table of tables) {
      const records = await db.table(table).toArray();
      for (const rec of records) {
        await db.table(table).update(rec.id, {
          user_id: userId,
          sync_status: "pending",
        });
        await db.sync_queue.put({
          id: `${table}:${rec.id}`,
          table,
          record_id: rec.id,
          operation: rec.deleted_at ? "delete" : "upsert",
          queued_at: ts,
        });
      }
    }
  });

  return syncNow();
}

/**
 * Runs a bidirectional push-then-pull sync if online and authenticated.
 */
export async function syncNow(): Promise<SyncResult> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    return { ok: false, pushed: 0, pulled: 0, error: "Supabase is not configured." };
  }
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return { ok: false, pushed: 0, pulled: 0, error: "Offline — changes stay queued locally." };
  }

  try {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      return { ok: false, pushed: 0, pulled: 0, error: "Sign in to sync with the cloud." };
    }

    const pushed = await pushQueue(user.id);
    const pulled = await pullRemote(user.id);
    setLastSyncTimestamp(nowIso());
    return { ok: true, pushed, pulled };
  } catch (err) {
    return {
      ok: false,
      pushed: 0,
      pulled: 0,
      error: err instanceof Error ? err.message : "Sync failed.",
    };
  }
}
