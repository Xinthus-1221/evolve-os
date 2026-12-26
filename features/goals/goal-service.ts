import { createId, db, enqueueSync, nowIso } from "@/lib/db";
import { toDateKey } from "@/lib/date";
import { calculateGoalProgress } from "@/features/goals/goal-utils";
import type {
  Goal,
  GoalCheckIn,
  GoalMilestone,
  GoalPriority,
  GoalReminder,
  GoalStatus,
} from "@/types";

export interface GoalInput {
  title: string;
  description: string;
  category: string;
  priority: GoalPriority;
  start_date: string | null;
  target_date: string | null;
  success_criteria: string;
  reminder_frequency: GoalReminder;
  status: GoalStatus;
  progress: number;
  milestones: GoalMilestone[];
  linked_task_ids?: string[];
}

export async function recalculateGoalProgress(goalId: string): Promise<void> {
  const goal = await db.goals.get(goalId);
  if (!goal || goal.deleted_at) return;

  const linkedTasks = await db.tasks
    .filter((t) => !t.deleted_at && t.goal_id === goalId)
    .toArray();

  const { progress } = calculateGoalProgress(
    goal.milestones ?? [],
    linkedTasks,
    goal.progress
  );

  const nextStatus: GoalStatus =
    goal.status === "archived" || goal.status === "paused"
      ? goal.status
      : (goal.milestones.length > 0 || linkedTasks.length > 0) && progress === 100
        ? "completed"
        : goal.status === "completed" && progress < 100
          ? "active"
          : goal.status;

  if (progress !== goal.progress || nextStatus !== goal.status) {
    await db.goals.update(goalId, {
      progress,
      status: nextStatus,
      updated_at: nowIso(),
      sync_status: "pending",
    });
    await enqueueSync("goals", goalId, "upsert");
  }
}

export async function createGoal(input: GoalInput): Promise<Goal> {
  const ts = nowIso();
  const linkedTasks = input.linked_task_ids?.length
    ? await db.tasks
        .filter((t) => !t.deleted_at && input.linked_task_ids!.includes(t.id))
        .toArray()
    : [];

  const { progress } = calculateGoalProgress(
    input.milestones,
    linkedTasks,
    input.progress
  );

  const status: GoalStatus =
    input.status === "active" &&
    (input.milestones.length > 0 || linkedTasks.length > 0) &&
    progress === 100
      ? "completed"
      : input.status;

  const goal: Goal = {
    id: createId(),
    user_id: null,
    title: input.title.trim(),
    description: input.description.trim(),
    category: input.category.trim() || "Personal",
    priority: input.priority,
    start_date: input.start_date || null,
    target_date: input.target_date || null,
    success_criteria: input.success_criteria.trim(),
    reminder_frequency: input.reminder_frequency,
    status,
    progress,
    milestones: input.milestones,
    check_ins: [],
    created_at: ts,
    updated_at: ts,
    deleted_at: null,
    sync_status: "pending",
  };

  await db.transaction("rw", [db.goals, db.tasks, db.sync_queue], async () => {
    await db.goals.add(goal);
    await enqueueSync("goals", goal.id, "upsert");

    if (input.linked_task_ids) {
      for (const taskId of input.linked_task_ids) {
        await db.tasks.update(taskId, {
          goal_id: goal.id,
          updated_at: ts,
          sync_status: "pending",
        });
        await enqueueSync("tasks", taskId, "upsert");
      }
    }
  });

  return goal;
}

export async function updateGoal(id: string, input: GoalInput): Promise<void> {
  const ts = nowIso();
  const linkedTasks = input.linked_task_ids
    ? await db.tasks
        .filter((t) => !t.deleted_at && input.linked_task_ids!.includes(t.id))
        .toArray()
    : await db.tasks.filter((t) => !t.deleted_at && t.goal_id === id).toArray();

  const { progress } = calculateGoalProgress(
    input.milestones,
    linkedTasks,
    input.progress
  );

  const status: GoalStatus =
    input.status === "archived" || input.status === "paused"
      ? input.status
      : (input.milestones.length > 0 || linkedTasks.length > 0) && progress === 100
        ? "completed"
        : input.status;

  await db.transaction("rw", [db.goals, db.tasks, db.sync_queue], async () => {
    await db.goals.update(id, {
      title: input.title.trim(),
      description: input.description.trim(),
      category: input.category.trim() || "Personal",
      priority: input.priority,
      start_date: input.start_date || null,
      target_date: input.target_date || null,
      success_criteria: input.success_criteria.trim(),
      reminder_frequency: input.reminder_frequency,
      status,
      progress,
      milestones: input.milestones,
      updated_at: ts,
      sync_status: "pending",
    });
    await enqueueSync("goals", id, "upsert");

    if (input.linked_task_ids !== undefined) {
      const selected = new Set(input.linked_task_ids);
      const currentlyLinked = await db.tasks
        .filter((t) => !t.deleted_at && t.goal_id === id)
        .toArray();
      for (const task of currentlyLinked) {
        if (!selected.has(task.id)) {
          await db.tasks.update(task.id, {
            goal_id: null,
            milestone_id: null,
            updated_at: ts,
            sync_status: "pending",
          });
          await enqueueSync("tasks", task.id, "upsert");
        }
      }
      for (const taskId of selected) {
        await db.tasks.update(taskId, {
          goal_id: id,
          updated_at: ts,
          sync_status: "pending",
        });
        await enqueueSync("tasks", taskId, "upsert");
      }
    }
  });
}

export async function duplicateGoal(goal: Goal): Promise<Goal> {
  const ts = nowIso();
  const copy: Goal = {
    ...goal,
    id: createId(),
    title: `${goal.title} (Copy)`,
    status: "active",
    progress: 0,
    milestones: (goal.milestones ?? []).map((m) => ({
      ...m,
      id: createId(),
      completed: false,
    })),
    check_ins: [],
    created_at: ts,
    updated_at: ts,
    deleted_at: null,
    sync_status: "pending",
  };
  await db.goals.add(copy);
  await enqueueSync("goals", copy.id, "upsert");
  return copy;
}

export async function setGoalStatus(id: string, status: GoalStatus): Promise<void> {
  const patch: Partial<Goal> = {
    status,
    updated_at: nowIso(),
    sync_status: "pending",
  };
  if (status === "completed") patch.progress = 100;
  await db.goals.update(id, patch);
  await enqueueSync("goals", id, "upsert");
}

export async function updateGoalMilestones(
  goalId: string,
  milestones: GoalMilestone[]
): Promise<void> {
  const goal = await db.goals.get(goalId);
  if (!goal) return;

  const linkedTasks = await db.tasks
    .filter((t) => !t.deleted_at && t.goal_id === goalId)
    .toArray();
  const { progress } = calculateGoalProgress(
    milestones,
    linkedTasks,
    goal.progress
  );

  const status: GoalStatus =
    goal.status === "archived" || goal.status === "paused"
      ? goal.status
      : milestones.length > 0 && progress === 100
        ? "completed"
        : goal.status === "completed" && progress < 100
          ? "active"
          : goal.status;

  await db.goals.update(goalId, {
    milestones,
    progress,
    status,
    updated_at: nowIso(),
    sync_status: "pending",
  });
  await enqueueSync("goals", goalId, "upsert");
}

export async function toggleGoalMilestone(
  goal: Goal,
  milestoneId: string
): Promise<void> {
  const milestones = (goal.milestones ?? []).map((m) =>
    m.id === milestoneId ? { ...m, completed: !m.completed } : m
  );
  await updateGoalMilestones(goal.id, milestones);
}

export async function addGoalCheckIn(
  goalId: string,
  note: string
): Promise<GoalCheckIn | null> {
  const goal = await db.goals.get(goalId);
  if (!goal) return null;

  const checkIn: GoalCheckIn = {
    id: createId(),
    date: toDateKey(),
    note: note.trim(),
    progress_snapshot: goal.progress,
    created_at: nowIso(),
  };

  await db.goals.update(goalId, {
    check_ins: [checkIn, ...(goal.check_ins ?? [])],
    updated_at: nowIso(),
    sync_status: "pending",
  });
  await enqueueSync("goals", goalId, "upsert");
  return checkIn;
}

export async function deleteGoalCheckIn(
  goalId: string,
  checkInId: string
): Promise<void> {
  const goal = await db.goals.get(goalId);
  if (!goal) return;

  await db.goals.update(goalId, {
    check_ins: (goal.check_ins ?? []).filter((c) => c.id !== checkInId),
    updated_at: nowIso(),
    sync_status: "pending",
  });
  await enqueueSync("goals", goalId, "upsert");
}

export async function deleteGoal(id: string): Promise<void> {
  const ts = nowIso();
  await db.transaction("rw", [db.goals, db.tasks, db.sync_queue], async () => {
    await db.goals.update(id, {
      deleted_at: ts,
      updated_at: ts,
      sync_status: "pending",
    });
    await enqueueSync("goals", id, "delete");

    const linked = await db.tasks.where("goal_id").equals(id).toArray();
    for (const task of linked) {
      await db.tasks.update(task.id, {
        goal_id: null,
        milestone_id: null,
        updated_at: ts,
        sync_status: "pending",
      });
      await enqueueSync("tasks", task.id, "upsert");
    }
  });
}
