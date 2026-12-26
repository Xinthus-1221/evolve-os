"use client";

import * as React from "react";
import {
  Bell,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Flag,
  Link2,
  MessageSquarePlus,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetTitle,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ProgressBar } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { createId, db, enqueueSync, nowIso } from "@/lib/db";
import { formatShortDate, formatTimestamp } from "@/lib/date";
import { cn } from "@/lib/utils";
import {
  calculateGoalProgress,
  formatDaysRemaining,
  getDaysRemaining,
  getPriorityMeta,
} from "@/features/goals/goal-utils";
import {
  addGoalCheckIn,
  deleteGoalCheckIn,
  recalculateGoalProgress,
  toggleGoalMilestone,
  updateGoalMilestones,
} from "@/features/goals/goal-service";
import {
  createTask,
  toggleTaskCompleted,
} from "@/features/planner/task-service";
import { toast } from "@/stores/toast-store";
import type { Goal, Task } from "@/types";

interface GoalDetailSheetProps {
  goal: Goal | null;
  allTasks: Task[];
  onClose: () => void;
  onEdit: (goal: Goal) => void;
}

export function GoalDetailSheet({
  goal,
  allTasks,
  onClose,
  onEdit,
}: GoalDetailSheetProps) {
  const [newMilestoneTitle, setNewMilestoneTitle] = React.useState("");
  const [newMilestoneDue, setNewMilestoneDue] = React.useState("");
  const [newTaskTitle, setNewTaskTitle] = React.useState("");
  const [linkTaskId, setLinkTaskId] = React.useState("");
  const [checkInNote, setCheckInNote] = React.useState("");
  const [editingDeadline, setEditingDeadline] = React.useState(false);
  const [deadlineDraft, setDeadlineDraft] = React.useState("");

  React.useEffect(() => {
    if (goal) {
      setDeadlineDraft(goal.target_date ?? "");
      setEditingDeadline(false);
    }
  }, [goal]);

  if (!goal) {
    return (
      <Sheet open={false} onOpenChange={() => onClose()}>
        <SheetContent side="right" className="w-full sm:max-w-xl" aria-describedby={undefined}>
          <SheetTitle className="sr-only">Goal details</SheetTitle>
        </SheetContent>
      </Sheet>
    );
  }

  const linkedTasks = allTasks.filter((t) => t.goal_id === goal.id);
  const unlinkedTasks = allTasks.filter((t) => !t.goal_id && !t.completed);
  const pendingTasks = linkedTasks.filter((t) => !t.completed);
  const completedTasks = linkedTasks.filter((t) => t.completed);

  const milestones = goal.milestones ?? [];
  const pendingMilestones = milestones.filter((m) => !m.completed);
  const completedMilestones = milestones.filter((m) => m.completed);

  const breakdown = calculateGoalProgress(milestones, linkedTasks, goal.progress);
  const priorityMeta = getPriorityMeta(goal.priority ?? "medium");
  const days = getDaysRemaining(goal.target_date);

  const handleAddMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newMilestoneTitle.trim();
    if (!clean) return;
    await updateGoalMilestones(goal.id, [
      ...milestones,
      {
        id: createId(),
        title: clean,
        completed: false,
        due_date: newMilestoneDue || null,
      },
    ]);
    setNewMilestoneTitle("");
    setNewMilestoneDue("");
    toast("Milestone added", { variant: "success" });
  };

  const shiftMilestone = async (id: string, delta: -1 | 1) => {
    const idx = milestones.findIndex((m) => m.id === id);
    const target = idx + delta;
    if (idx === -1 || target < 0 || target >= milestones.length) return;
    const next = [...milestones];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    await updateGoalMilestones(goal.id, next);
  };

  const handleRemoveMilestone = async (id: string) => {
    await updateGoalMilestones(
      goal.id,
      milestones.filter((m) => m.id !== id)
    );
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    await createTask({
      title: newTaskTitle,
      notes: "",
      due_date: goal.target_date,
      priority: goal.priority ?? "medium",
      goal_id: goal.id,
    });
    setNewTaskTitle("");
    toast("Task created and linked", { variant: "success" });
  };

  const handleLinkExisting = async () => {
    if (!linkTaskId) return;
    await db.tasks.update(linkTaskId, {
      goal_id: goal.id,
      updated_at: nowIso(),
      sync_status: "pending",
    });
    await enqueueSync("tasks", linkTaskId, "upsert");
    await recalculateGoalProgress(goal.id);
    setLinkTaskId("");
    toast("Task linked to goal", { variant: "success" });
  };

  const handleUnlinkTask = async (taskId: string) => {
    await db.tasks.update(taskId, {
      goal_id: null,
      milestone_id: null,
      updated_at: nowIso(),
      sync_status: "pending",
    });
    await enqueueSync("tasks", taskId, "upsert");
    await recalculateGoalProgress(goal.id);
  };

  const handleAddCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkInNote.trim()) return;
    await addGoalCheckIn(goal.id, checkInNote);
    setCheckInNote("");
    toast("Check-in saved", { variant: "success" });
  };

  const handleSaveDeadline = async () => {
    await db.goals.update(goal.id, {
      target_date: deadlineDraft || null,
      updated_at: nowIso(),
      sync_status: "pending",
    });
    await enqueueSync("goals", goal.id, "upsert");
    setEditingDeadline(false);
    toast("Deadline updated", { variant: "success" });
  };

  return (
    <Sheet open={true} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-xl overflow-y-auto p-6 space-y-6"
        aria-describedby={undefined}
      >
        {/* Header */}
        <div className="space-y-3 pr-8">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="outline">{goal.category}</Badge>
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium",
                priorityMeta.badge
              )}
            >
              <Flag className="h-2.5 w-2.5" />
              {priorityMeta.label}
            </span>
            <Badge
              variant={goal.status === "completed" ? "default" : "secondary"}
              className="capitalize"
            >
              {goal.status}
            </Badge>
            {goal.reminder_frequency && goal.reminder_frequency !== "none" && (
              <Badge variant="outline" className="gap-1 capitalize">
                <Bell className="h-2.5 w-2.5 text-primary" />
                {goal.reminder_frequency}
              </Badge>
            )}
          </div>

          <div className="flex items-start justify-between gap-2">
            <SheetTitle className="text-xl font-semibold tracking-tight text-foreground leading-snug">
              {goal.title}
            </SheetTitle>
            <Button
              variant="outline"
              size="sm"
              className="shrink-0"
              onClick={() => onEdit(goal)}
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </Button>
          </div>

          {goal.description && (
            <p className="text-xs leading-relaxed text-muted-foreground">
              {goal.description}
            </p>
          )}

          {goal.success_criteria && (
            <div className="eos-inset rounded-xl p-3 text-xs">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Success Criteria
              </p>
              <p className="mt-1 text-foreground">{goal.success_criteria}</p>
            </div>
          )}
        </div>

        {/* Overall progress & deadline */}
        <div className="eos-surface rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-foreground">
                Overall Progress
              </p>
              <p className="text-[11px] text-muted-foreground">{breakdown.label}</p>
            </div>
            <span className="text-2xl font-bold tabular-nums text-foreground">
              {breakdown.progress}%
            </span>
          </div>
          <ProgressBar value={breakdown.progress} label={goal.title} />

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/60 text-xs">
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <Calendar className="h-3.5 w-3.5 text-primary" />
              {goal.start_date ? `${formatShortDate(goal.start_date)} → ` : ""}
              {goal.target_date ? formatShortDate(goal.target_date) : "No target date"}
              {days !== null && (
                <span
                  className={cn(
                    "font-medium",
                    days < 0 && goal.status === "active"
                      ? "text-destructive"
                      : "text-foreground"
                  )}
                >
                  ({formatDaysRemaining(days)})
                </span>
              )}
            </span>

            {!editingDeadline ? (
              <button
                type="button"
                onClick={() => setEditingDeadline(true)}
                className="text-[11px] font-medium text-primary hover:underline"
              >
                Update deadline
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <Input
                  type="date"
                  value={deadlineDraft}
                  onChange={(e) => setDeadlineDraft(e.target.value)}
                  className="h-7 w-36 text-[11px]"
                />
                <Button size="sm" className="h-7 px-2.5 text-[11px]" onClick={handleSaveDeadline}>
                  Save
                </Button>
              </div>
            )}
          </div>
        </div>

        <Separator />

        {/* Milestone Timeline */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground">
              Milestones ({completedMilestones.length}/{milestones.length})
            </h3>
          </div>

          <form onSubmit={handleAddMilestone} className="flex flex-col gap-2 sm:flex-row">
            <Input
              placeholder="Add milestone..."
              value={newMilestoneTitle}
              onChange={(e) => setNewMilestoneTitle(e.target.value)}
              className="h-8 flex-1 text-xs"
            />
            <Input
              type="date"
              value={newMilestoneDue}
              onChange={(e) => setNewMilestoneDue(e.target.value)}
              className="h-8 text-xs sm:w-36"
            />
            <Button type="submit" size="sm" variant="outline" className="h-8">
              <Plus className="h-3.5 w-3.5" />
              Add
            </Button>
          </form>

          {milestones.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No milestones yet. Adding milestones auto-calculates progress.
            </p>
          ) : (
            <div className="space-y-3">
              {pendingMilestones.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Pending ({pendingMilestones.length})
                  </p>
                  <ul className="space-y-1.5">
                    {pendingMilestones.map((m) => (
                      <li
                        key={m.id}
                        className="eos-inset flex items-center gap-2 rounded-xl px-3 py-2 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => void toggleGoalMilestone(goal, m.id)}
                          aria-label={`Complete ${m.title}`}
                          className="flex h-4 w-4 shrink-0 items-center justify-center rounded border border-border hover:border-primary"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium text-foreground">
                            {m.title}
                          </p>
                          {m.due_date && (
                            <p className="text-[10px] text-muted-foreground">
                              Due {formatShortDate(m.due_date)}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          aria-label="Move up"
                          onClick={() => void shiftMilestone(m.id, -1)}
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <ChevronUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Move down"
                          onClick={() => void shiftMilestone(m.id, 1)}
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <ChevronDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${m.title}`}
                          onClick={() => void handleRemoveMilestone(m.id)}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {completedMilestones.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Completed ({completedMilestones.length})
                  </p>
                  <ul className="space-y-1.5">
                    {completedMilestones.map((m) => (
                      <li
                        key={m.id}
                        className="eos-inset flex items-center gap-2 rounded-xl px-3 py-2 text-xs opacity-75"
                      >
                        <button
                          type="button"
                          onClick={() => void toggleGoalMilestone(goal, m.id)}
                          aria-label={`Reopen ${m.title}`}
                          className="eos-btn-primary flex h-4 w-4 shrink-0 items-center justify-center rounded border-transparent"
                        >
                          <Check className="h-2.5 w-2.5 stroke-[3]" />
                        </button>
                        <span className="flex-1 truncate line-through text-foreground">
                          {m.title}
                        </span>
                        <button
                          type="button"
                          aria-label={`Delete ${m.title}`}
                          onClick={() => void handleRemoveMilestone(m.id)}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </section>

        <Separator />

        {/* Linked Planner Tasks */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <Link2 className="h-4 w-4 text-primary" />
              Linked Planner Tasks ({completedTasks.length}/{linkedTasks.length})
            </h3>
          </div>

          <form onSubmit={handleCreateTask} className="flex gap-2">
            <Input
              placeholder="Create a task for this goal..."
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              className="h-8 flex-1 text-xs"
            />
            <Button type="submit" size="sm" variant="outline" className="h-8">
              <Plus className="h-3.5 w-3.5" />
              Add task
            </Button>
          </form>

          {unlinkedTasks.length > 0 && (
            <div className="flex gap-2">
              <select
                value={linkTaskId}
                onChange={(e) => setLinkTaskId(e.target.value)}
                aria-label="Link existing task"
                className="eos-inset h-8 flex-1 rounded-lg px-2.5 text-xs text-foreground"
              >
                <option value="">Link existing planner task...</option>
                {unlinkedTasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8"
                disabled={!linkTaskId}
                onClick={handleLinkExisting}
              >
                Link
              </Button>
            </div>
          )}

          {linkedTasks.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No planner tasks linked to this goal yet.
            </p>
          ) : (
            <div className="space-y-2">
              {[...pendingTasks, ...completedTasks].map((t) => (
                <div
                  key={t.id}
                  className="eos-inset flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => void toggleTaskCompleted(t)}
                    className={cn(
                      "flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-all",
                      t.completed
                        ? "eos-btn-primary border-transparent"
                        : "border-border hover:border-primary"
                    )}
                  >
                    {t.completed && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                  </button>
                  <span
                    className={cn(
                      "flex-1 truncate text-foreground",
                      t.completed && "line-through opacity-55"
                    )}
                  >
                    {t.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleUnlinkTask(t.id)}
                    className="text-[10px] text-muted-foreground hover:text-destructive"
                  >
                    Unlink
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <Separator />

        {/* Check-ins & Progress Notes */}
        <section className="space-y-3 pb-4">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
            <MessageSquarePlus className="h-4 w-4 text-primary" />
            Check-ins &amp; Reflections ({(goal.check_ins ?? []).length})
          </h3>

          <form onSubmit={handleAddCheckIn} className="space-y-2">
            <Textarea
              placeholder="Write a quick progress update or reflection..."
              value={checkInNote}
              onChange={(e) => setCheckInNote(e.target.value)}
              className="min-h-[72px] text-xs"
            />
            <div className="flex justify-end">
              <Button type="submit" size="sm" disabled={!checkInNote.trim()}>
                Log check-in
              </Button>
            </div>
          </form>

          {(goal.check_ins ?? []).length > 0 && (
            <ul className="space-y-2">
              {(goal.check_ins ?? []).map((c) => (
                <li
                  key={c.id}
                  className="eos-inset space-y-1.5 rounded-xl p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
                    <span>
                      {formatTimestamp(c.created_at)} ·{" "}
                      <strong className="text-foreground">
                        {c.progress_snapshot}%
                      </strong>
                    </span>
                    <button
                      type="button"
                      aria-label="Delete check-in"
                      onClick={() => void deleteGoalCheckIn(goal.id, c.id)}
                      className="hover:text-destructive"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                  <p className="leading-relaxed text-foreground/90">{c.note}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </SheetContent>
    </Sheet>
  );
}
