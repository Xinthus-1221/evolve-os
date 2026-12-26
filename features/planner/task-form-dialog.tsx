"use client";

import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createId } from "@/lib/db";
import { toDateKey } from "@/lib/date";
import { cn } from "@/lib/utils";
import {
  TASK_CATEGORIES,
  type TaskInput,
} from "@/features/planner/task-service";
import type {
  Goal,
  Task,
  TaskCategory,
  TaskPriority,
  TaskRecurrence,
  TaskStatus,
  TaskSubtask,
} from "@/types";

interface TaskFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing?: Task | null;
  goals: Goal[];
  onSave: (input: TaskInput) => Promise<void>;
}

export function TaskFormDialog({
  open,
  onOpenChange,
  editing,
  goals,
  onSave,
}: TaskFormDialogProps) {
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [dueDate, setDueDate] = React.useState(toDateKey());
  const [startTime, setStartTime] = React.useState("");
  const [endTime, setEndTime] = React.useState("");
  const [priority, setPriority] = React.useState<TaskPriority>("medium");
  const [category, setCategory] = React.useState<TaskCategory>("Personal");
  const [status, setStatus] = React.useState<TaskStatus>("pending");
  const [recurrence, setRecurrence] = React.useState<TaskRecurrence>("none");
  const [reminderTime, setReminderTime] = React.useState("");
  const [goalId, setGoalId] = React.useState("");
  const [milestoneId, setMilestoneId] = React.useState("");
  const [subtasks, setSubtasks] = React.useState<TaskSubtask[]>([]);
  const [subtaskDraft, setSubtaskDraft] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    if (editing) {
      setTitle(editing.title);
      setDescription(editing.description ?? "");
      setNotes(editing.notes);
      setDueDate(editing.due_date ?? "");
      setStartTime(editing.start_time ?? "");
      setEndTime(editing.end_time ?? "");
      setPriority(editing.priority);
      setCategory(editing.category ?? "Personal");
      setStatus(editing.status ?? (editing.completed ? "completed" : "pending"));
      setRecurrence(editing.recurrence ?? "none");
      setReminderTime(editing.reminder_time ?? "");
      setGoalId(editing.goal_id ?? "");
      setMilestoneId(editing.milestone_id ?? "");
      setSubtasks(editing.subtasks ?? []);
    } else {
      setTitle("");
      setDescription("");
      setNotes("");
      setDueDate(toDateKey());
      setStartTime("");
      setEndTime("");
      setPriority("medium");
      setCategory("Personal");
      setStatus("pending");
      setRecurrence("none");
      setReminderTime("");
      setGoalId("");
      setMilestoneId("");
      setSubtasks([]);
    }
    setSubtaskDraft("");
    setError(null);
  }, [open, editing]);

  const selectedGoal = React.useMemo(
    () => goals.find((g) => g.id === goalId) ?? null,
    [goals, goalId]
  );

  const addSubtask = () => {
    const clean = subtaskDraft.trim();
    if (!clean) return;
    setSubtasks((prev) => [
      ...prev,
      { id: createId(), title: clean, completed: false },
    ]);
    setSubtaskDraft("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Please enter a task title.");
      return;
    }
    if (startTime && endTime && endTime < startTime) {
      setError("End time must be after start time.");
      return;
    }

    setError(null);
    setSaving(true);
    try {
      await onSave({
        title,
        description,
        notes,
        due_date: dueDate || null,
        start_time: startTime || null,
        end_time: endTime || null,
        priority,
        category,
        status,
        subtasks,
        recurrence,
        reminder_time: reminderTime || null,
        goal_id: goalId || null,
        milestone_id: goalId && milestoneId ? milestoneId : null,
      });
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save task.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit task" : "Create new task"}</DialogTitle>
          <DialogDescription>
            Schedule timing, recurrence, subtasks, and link to your goals.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="task-title">Task title *</Label>
            <Input
              id="task-title"
              placeholder="e.g. Finish project wireframes"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={160}
              autoFocus
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="task-desc">Description (optional)</Label>
            <Input
              id="task-desc"
              placeholder="Short summary of the deliverable..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="task-category">Category</Label>
              <select
                id="task-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as TaskCategory)}
                className="eos-inset h-9 w-full rounded-lg px-2.5 text-xs text-foreground"
              >
                {TASK_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="task-priority">Priority</Label>
              <select
                id="task-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="eos-inset h-9 w-full rounded-lg px-2.5 text-xs text-foreground"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="task-status">Status</Label>
              <select
                id="task-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="eos-inset h-9 w-full rounded-lg px-2.5 text-xs text-foreground"
              >
                <option value="pending">Pending</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="task-due">Due date</Label>
              <Input
                id="task-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="task-start">Start time</Label>
              <Input
                id="task-start"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="task-end">End time</Label>
              <Input
                id="task-end"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="text-xs"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="task-recurrence">Recurrence</Label>
              <select
                id="task-recurrence"
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as TaskRecurrence)}
                className="eos-inset h-9 w-full rounded-lg px-2.5 text-xs text-foreground"
              >
                <option value="none">Does not repeat</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="custom">Custom</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="task-reminder">Reminder time</Label>
              <Input
                id="task-reminder"
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className="text-xs"
              />
            </div>
          </div>

          {/* Goal & Milestone Linking */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="task-goal">Link to goal</Label>
              <select
                id="task-goal"
                value={goalId}
                onChange={(e) => {
                  setGoalId(e.target.value);
                  setMilestoneId("");
                }}
                className="eos-inset h-9 w-full rounded-lg px-2.5 text-xs text-foreground"
              >
                <option value="">No goal linked</option>
                {goals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </div>

            {selectedGoal && (selectedGoal.milestones ?? []).length > 0 && (
              <div className="space-y-1.5">
                <Label htmlFor="task-milestone">Link to milestone</Label>
                <select
                  id="task-milestone"
                  value={milestoneId}
                  onChange={(e) => setMilestoneId(e.target.value)}
                  className="eos-inset h-9 w-full rounded-lg px-2.5 text-xs text-foreground"
                >
                  <option value="">No specific milestone</option>
                  {selectedGoal.milestones.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Subtasks checklist */}
          <div className="space-y-2">
            <Label>Subtasks / checklist</Label>
            <div className="flex gap-2">
              <Input
                placeholder="Add a subtask..."
                value={subtaskDraft}
                onChange={(e) => setSubtaskDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addSubtask();
                  }
                }}
                className="h-8 flex-1 text-xs"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8"
                onClick={addSubtask}
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </Button>
            </div>
            {subtasks.length > 0 && (
              <ul className="space-y-1 max-h-32 overflow-y-auto">
                {subtasks.map((s) => (
                  <li
                    key={s.id}
                    className="eos-inset flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs"
                  >
                    <label className="flex flex-1 items-center gap-2 min-w-0 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={s.completed}
                        onChange={() =>
                          setSubtasks((prev) =>
                            prev.map((x) =>
                              x.id === s.id ? { ...x, completed: !x.completed } : x
                            )
                          )
                        }
                        className="accent-emerald-500"
                      />
                      <span
                        className={cn(
                          "truncate text-foreground",
                          s.completed && "line-through opacity-55"
                        )}
                      >
                        {s.title}
                      </span>
                    </label>
                    <button
                      type="button"
                      aria-label={`Remove ${s.title}`}
                      onClick={() =>
                        setSubtasks((prev) => prev.filter((x) => x.id !== s.id))
                      }
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="task-notes">Notes (optional)</Label>
            <Textarea
              id="task-notes"
              placeholder="Context, links, or preparation notes..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="min-h-[68px]"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs font-medium text-destructive">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? "Saving..." : editing ? "Save changes" : "Add task"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
