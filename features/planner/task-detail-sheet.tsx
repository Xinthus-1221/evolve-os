"use client";

import * as React from "react";
import {
  Bell,
  Calendar,
  Check,
  Clock,
  Link2,
  Pencil,
  Plus,
  Repeat,
  Trash2,
} from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { createId } from "@/lib/db";
import { formatShortDate, formatTimestamp } from "@/lib/date";
import { cn } from "@/lib/utils";
import {
  toggleTaskCompleted,
  updateTaskSubtasks,
} from "@/features/planner/task-service";
import type { Goal, Task } from "@/types";

interface TaskDetailSheetProps {
  task: Task | null;
  goals: Goal[];
  onClose: () => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
}

export function TaskDetailSheet({
  task,
  goals,
  onClose,
  onEdit,
  onDelete,
}: TaskDetailSheetProps) {
  const [subtaskDraft, setSubtaskDraft] = React.useState("");

  if (!task) {
    return (
      <Sheet open={false} onOpenChange={() => onClose()}>
        <SheetContent side="right" className="w-full sm:max-w-lg" aria-describedby={undefined}>
          <SheetTitle className="sr-only">Task details</SheetTitle>
        </SheetContent>
      </Sheet>
    );
  }

  const linkedGoal = task.goal_id
    ? goals.find((g) => g.id === task.goal_id) ?? null
    : null;
  const linkedMilestone =
    linkedGoal && task.milestone_id
      ? linkedGoal.milestones?.find((m) => m.id === task.milestone_id) ?? null
      : null;

  const subtasks = task.subtasks ?? [];
  const sessions = task.focus_sessions ?? [];

  const handleAddSubtask = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = subtaskDraft.trim();
    if (!clean) return;
    await updateTaskSubtasks(task.id, [
      ...subtasks,
      { id: createId(), title: clean, completed: false },
    ]);
    setSubtaskDraft("");
  };

  return (
    <Sheet open={true} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-lg overflow-y-auto p-6 space-y-5"
        aria-describedby={undefined}
      >
        {/* Header */}
        <div className="space-y-3 pr-8">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="outline">{task.category ?? "Personal"}</Badge>
            <Badge variant="secondary" className="capitalize">
              {task.priority}
            </Badge>
            <Badge
              variant={task.completed ? "default" : "outline"}
              className="capitalize"
            >
              {task.completed
                ? "Completed"
                : task.status === "in_progress"
                  ? "In Progress"
                  : "Pending"}
            </Badge>
          </div>

          <SheetTitle
            className={cn(
              "text-xl font-semibold leading-snug text-foreground",
              task.completed && "line-through opacity-65"
            )}
          >
            {task.title}
          </SheetTitle>

          {task.description && (
            <p className="text-sm text-muted-foreground">{task.description}</p>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button
              size="sm"
              onClick={() => void toggleTaskCompleted(task)}
            >
              <Check className="h-3.5 w-3.5" />
              {task.completed ? "Mark incomplete" : "Complete"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => onEdit(task)}
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="text-destructive"
              onClick={() => onDelete(task)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        <Separator />

        {/* Meta grid */}
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="eos-inset rounded-xl p-3 space-y-1">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Schedule
            </p>
            <p className="flex items-center gap-1.5 font-medium text-foreground">
              <Calendar className="h-3.5 w-3.5 text-primary" />
              {task.due_date ? formatShortDate(task.due_date) : "Unscheduled"}
            </p>
            {(task.start_time || task.end_time) && (
              <p className="text-[11px] text-muted-foreground">
                {task.start_time ?? "—"} – {task.end_time ?? "—"}
              </p>
            )}
          </div>

          <div className="eos-inset rounded-xl p-3 space-y-1">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Time Tracking
            </p>
            <p className="flex items-center gap-1.5 font-medium text-foreground">
              <Clock className="h-3.5 w-3.5 text-primary" />
              {task.actual_minutes ?? 0}m logged
            </p>
            {task.estimated_minutes && (
              <p className="text-[11px] text-muted-foreground">
                Est. {task.estimated_minutes}m planned
              </p>
            )}
          </div>

          {task.recurrence && task.recurrence !== "none" && (
            <div className="eos-inset rounded-xl p-3 space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Recurrence
              </p>
              <p className="flex items-center gap-1.5 font-medium capitalize text-foreground">
                <Repeat className="h-3.5 w-3.5 text-primary" />
                {task.recurrence}
              </p>
            </div>
          )}

          {task.reminder_time && (
            <div className="eos-inset rounded-xl p-3 space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Reminder
              </p>
              <p className="flex items-center gap-1.5 font-medium text-foreground">
                <Bell className="h-3.5 w-3.5 text-primary" />
                {task.reminder_time}
              </p>
            </div>
          )}
        </div>

        {/* Linked Goal */}
        {linkedGoal && (
          <div className="eos-surface rounded-xl p-3.5 space-y-1 text-xs">
            <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              <Link2 className="h-3 w-3 text-primary" />
              Linked Goal
            </p>
            <p className="font-semibold text-foreground">{linkedGoal.title}</p>
            {linkedMilestone && (
              <p className="text-muted-foreground">
                Milestone: {linkedMilestone.title}
              </p>
            )}
          </div>
        )}

        {/* Subtasks */}
        <section className="space-y-2.5">
          <h3 className="text-sm font-semibold text-foreground">
            Subtasks ({subtasks.filter((s) => s.completed).length}/{subtasks.length})
          </h3>
          <form onSubmit={handleAddSubtask} className="flex gap-2">
            <Input
              placeholder="Add subtask..."
              value={subtaskDraft}
              onChange={(e) => setSubtaskDraft(e.target.value)}
              className="h-8 flex-1 text-xs"
            />
            <Button type="submit" size="sm" variant="outline" className="h-8">
              <Plus className="h-3.5 w-3.5" />
              Add
            </Button>
          </form>
          {subtasks.length > 0 && (
            <ul className="space-y-1.5">
              {subtasks.map((s) => (
                <li
                  key={s.id}
                  className="eos-inset flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs"
                >
                  <button
                    type="button"
                    onClick={() =>
                      void updateTaskSubtasks(
                        task.id,
                        subtasks.map((x) =>
                          x.id === s.id ? { ...x, completed: !x.completed } : x
                        )
                      )
                    }
                    className={cn(
                      "flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                      s.completed
                        ? "eos-btn-primary border-transparent"
                        : "border-border"
                    )}
                  >
                    {s.completed && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                  </button>
                  <span
                    className={cn(
                      "flex-1 truncate text-foreground",
                      s.completed && "line-through opacity-55"
                    )}
                  >
                    {s.title}
                  </span>
                  <button
                    type="button"
                    aria-label={`Remove ${s.title}`}
                    onClick={() =>
                      void updateTaskSubtasks(
                        task.id,
                        subtasks.filter((x) => x.id !== s.id)
                      )
                    }
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Notes */}
        {task.notes && (
          <section className="space-y-1.5">
            <h3 className="text-sm font-semibold text-foreground">Notes</h3>
            <p className="eos-inset rounded-xl p-3.5 text-xs leading-relaxed text-foreground/90 whitespace-pre-wrap">
              {task.notes}
            </p>
          </section>
        )}

        {/* Focus History */}
        {sessions.length > 0 && (
          <section className="space-y-2 pb-4">
            <h3 className="text-sm font-semibold text-foreground">
              Focus Sessions ({sessions.length})
            </h3>
            <ul className="space-y-1.5">
              {sessions.map((s) => (
                <li
                  key={s.id}
                  className="eos-inset flex items-center justify-between rounded-xl px-3 py-2 text-xs"
                >
                  <span className="capitalize font-medium text-foreground">
                    {s.mode} session
                  </span>
                  <span className="text-muted-foreground">
                    {s.duration_minutes}m · {formatTimestamp(s.started_at)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </SheetContent>
    </Sheet>
  );
}
