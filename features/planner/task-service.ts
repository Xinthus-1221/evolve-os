import { createId, db, enqueueSync, nowIso } from "@/lib/db";
import { addDays, fromDateKey, toDateKey } from "@/lib/date";
import { recalculateGoalProgress } from "@/features/goals/goal-service";
import type {
  FocusSession,
  Task,
  TaskCategory,
  TaskPriority,
  TaskRecurrence,
  TaskStatus,
  TaskSubtask,
} from "@/types";

export const TASK_CATEGORIES: TaskCategory[] = [
  "Work",
  "Study",
  "Personal",
  "Health",
  "Other",
];

export interface TaskInput {
  title: string;
  description?: string;
  notes: string;
  due_date: string | null;
  start_time?: string | null;
  end_time?: string | null;
  estimated_minutes?: number | null;
  priority: TaskPriority;
  category?: TaskCategory;
  status?: TaskStatus;
  subtasks?: TaskSubtask[];
  recurrence?: TaskRecurrence;
  reminder_time?: string | null;
  goal_id: string | null;
  milestone_id?: string | null;
}

function getNextRecurrenceDate(
  baseDate: string,
  recurrence: TaskRecurrence
): string | null {
  if (recurrence === "daily") return addDays(baseDate, 1);
  if (recurrence === "weekly") return addDays(baseDate, 7);
  if (recurrence === "monthly") {
    const d = fromDateKey(baseDate);
    d.setMonth(d.getMonth() + 1);
    return toDateKey(d);
  }
  return null;
}

export async function createTask(input: TaskInput): Promise<Task> {
  const ts = nowIso();
  const existing = await db.tasks.filter((t) => !t.deleted_at).toArray();
  const maxOrder = existing.reduce(
    (max, t, idx) => Math.max(max, t.sort_order ?? idx),
    -1
  );
  const completed = input.status === "completed";

  const task: Task = {
    id: createId(),
    user_id: null,
    title: input.title.trim(),
    description: input.description?.trim() ?? "",
    notes: input.notes.trim(),
    due_date: input.due_date || null,
    start_time: input.start_time || null,
    end_time: input.end_time || null,
    estimated_minutes:
      input.estimated_minutes && input.estimated_minutes > 0
        ? input.estimated_minutes
        : null,
    actual_minutes: 0,
    priority: input.priority,
    category: input.category ?? "Personal",
    status: input.status ?? "pending",
    subtasks: input.subtasks ?? [],
    recurrence: input.recurrence ?? "none",
    reminder_time: input.reminder_time || null,
    sort_order: maxOrder + 1,
    focus_sessions: [],
    completed,
    completed_at: completed ? ts : null,
    goal_id: input.goal_id || null,
    milestone_id: input.milestone_id ?? null,
    created_at: ts,
    updated_at: ts,
    deleted_at: null,
    sync_status: "pending",
  };

  await db.tasks.add(task);
  await enqueueSync("tasks", task.id, "upsert");
  if (task.goal_id) await recalculateGoalProgress(task.goal_id);
  return task;
}

export async function updateTask(id: string, input: TaskInput): Promise<void> {
  const prev = await db.tasks.get(id);
  const status = input.status ?? prev?.status ?? "pending";
  const completed = status === "completed";
  const ts = nowIso();

  await db.tasks.update(id, {
    title: input.title.trim(),
    description: input.description?.trim() ?? "",
    notes: input.notes.trim(),
    due_date: input.due_date || null,
    start_time: input.start_time || null,
    end_time: input.end_time || null,
    estimated_minutes:
      input.estimated_minutes && input.estimated_minutes > 0
        ? input.estimated_minutes
        : null,
    priority: input.priority,
    category: input.category ?? prev?.category ?? "Personal",
    status,
    subtasks: input.subtasks ?? prev?.subtasks ?? [],
    recurrence: input.recurrence ?? prev?.recurrence ?? "none",
    reminder_time: input.reminder_time || null,
    completed,
    completed_at: completed ? prev?.completed_at ?? ts : null,
    goal_id: input.goal_id || null,
    milestone_id: input.milestone_id ?? null,
    updated_at: ts,
    sync_status: "pending",
  });
  await enqueueSync("tasks", id, "upsert");
  if (prev?.goal_id && prev.goal_id !== input.goal_id) {
    await recalculateGoalProgress(prev.goal_id);
  }
  if (input.goal_id) await recalculateGoalProgress(input.goal_id);
}

export async function duplicateTask(task: Task): Promise<Task> {
  const ts = nowIso();
  const copy: Task = {
    ...task,
    id: createId(),
    title: `${task.title} (Copy)`,
    status: "pending",
    completed: false,
    completed_at: null,
    actual_minutes: 0,
    focus_sessions: [],
    subtasks: (task.subtasks ?? []).map((s) => ({
      ...s,
      id: createId(),
      completed: false,
    })),
    created_at: ts,
    updated_at: ts,
    deleted_at: null,
    sync_status: "pending",
  };
  await db.tasks.add(copy);
  await enqueueSync("tasks", copy.id, "upsert");
  if (copy.goal_id) await recalculateGoalProgress(copy.goal_id);
  return copy;
}

export async function toggleTaskCompleted(task: Task): Promise<boolean> {
  const next = !task.completed;
  const ts = nowIso();
  await db.tasks.update(task.id, {
    completed: next,
    status: next ? "completed" : "pending",
    completed_at: next ? ts : null,
    updated_at: ts,
    sync_status: "pending",
  });
  await enqueueSync("tasks", task.id, "upsert");

  // Auto-generate next occurrence for recurring tasks
  if (
    next &&
    task.recurrence &&
    task.recurrence !== "none" &&
    task.recurrence !== "custom" &&
    task.due_date
  ) {
    const nextDate = getNextRecurrenceDate(task.due_date, task.recurrence);
    if (nextDate) {
      const exists = await db.tasks
        .filter(
          (t) =>
            !t.deleted_at &&
            t.due_date === nextDate &&
            t.title.trim().toLowerCase() === task.title.trim().toLowerCase()
        )
        .first();
      if (!exists) {
        await createTask({
          title: task.title,
          description: task.description,
          notes: task.notes,
          due_date: nextDate,
          start_time: task.start_time,
          end_time: task.end_time,
          estimated_minutes: task.estimated_minutes,
          priority: task.priority,
          category: task.category,
          status: "pending",
          subtasks: (task.subtasks ?? []).map((s) => ({
            ...s,
            id: createId(),
            completed: false,
          })),
          recurrence: task.recurrence,
          reminder_time: task.reminder_time,
          goal_id: task.goal_id,
          milestone_id: task.milestone_id,
        });
      }
    }
  }

  if (task.goal_id) await recalculateGoalProgress(task.goal_id);
  return next;
}

export async function rescheduleTask(
  taskId: string,
  newDate: string
): Promise<void> {
  await db.tasks.update(taskId, {
    due_date: newDate,
    updated_at: nowIso(),
    sync_status: "pending",
  });
  await enqueueSync("tasks", taskId, "upsert");
}

export async function reorderTasks(orderedIds: string[]): Promise<void> {
  const ts = nowIso();
  await db.transaction("rw", [db.tasks, db.sync_queue], async () => {
    for (let i = 0; i < orderedIds.length; i++) {
      await db.tasks.update(orderedIds[i], {
        sort_order: i,
        updated_at: ts,
        sync_status: "pending",
      });
      await enqueueSync("tasks", orderedIds[i], "upsert");
    }
  });
}

export async function logFocusSession(
  taskId: string,
  durationMinutes: number,
  mode: "focus" | "pomodoro"
): Promise<void> {
  const task = await db.tasks.get(taskId);
  if (!task) return;
  const session: FocusSession = {
    id: createId(),
    started_at: nowIso(),
    duration_minutes: Math.max(1, Math.round(durationMinutes)),
    mode,
  };
  const nextActual = (task.actual_minutes ?? 0) + session.duration_minutes;
  await db.tasks.update(taskId, {
    actual_minutes: nextActual,
    focus_sessions: [session, ...(task.focus_sessions ?? [])],
    updated_at: nowIso(),
    sync_status: "pending",
  });
  await enqueueSync("tasks", taskId, "upsert");
}

export async function updateTaskSubtasks(
  taskId: string,
  subtasks: TaskSubtask[]
): Promise<void> {
  await db.tasks.update(taskId, {
    subtasks,
    updated_at: nowIso(),
    sync_status: "pending",
  });
  await enqueueSync("tasks", taskId, "upsert");
}

export async function deleteTask(id: string): Promise<void> {
  const prev = await db.tasks.get(id);
  await db.tasks.update(id, {
    deleted_at: nowIso(),
    updated_at: nowIso(),
    sync_status: "pending",
  });
  await enqueueSync("tasks", id, "delete");
  if (prev?.goal_id) await recalculateGoalProgress(prev.goal_id);
}
