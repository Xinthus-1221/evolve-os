"use client";

import * as React from "react";
import { ChevronDown, ChevronUp, Plus, Trash2 } from "lucide-react";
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
import { GOAL_CATEGORIES, GOAL_PRIORITIES } from "@/features/goals/goal-utils";
import type { GoalInput } from "@/features/goals/goal-service";
import type {
  Goal,
  GoalMilestone,
  GoalPriority,
  GoalReminder,
  GoalStatus,
  Task,
} from "@/types";

interface GoalFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing?: Goal | null;
  availableTasks: Task[];
  onSave: (input: GoalInput) => Promise<void>;
}

export function GoalFormDialog({
  open,
  onOpenChange,
  editing,
  availableTasks,
  onSave,
}: GoalFormDialogProps) {
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [category, setCategory] = React.useState<string>("Personal");
  const [priority, setPriority] = React.useState<GoalPriority>("medium");
  const [startDate, setStartDate] = React.useState(toDateKey());
  const [targetDate, setTargetDate] = React.useState("");
  const [successCriteria, setSuccessCriteria] = React.useState("");
  const [reminder, setReminder] = React.useState<GoalReminder>("weekly");
  const [status, setStatus] = React.useState<GoalStatus>("active");
  const [progress, setProgress] = React.useState(0);
  const [milestones, setMilestones] = React.useState<GoalMilestone[]>([]);
  const [milestoneDraft, setMilestoneDraft] = React.useState("");
  const [milestoneDue, setMilestoneDue] = React.useState("");
  const [linkedTaskIds, setLinkedTaskIds] = React.useState<string[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    if (editing) {
      setTitle(editing.title);
      setDescription(editing.description);
      setCategory(editing.category || "Personal");
      setPriority(editing.priority ?? "medium");
      setStartDate(editing.start_date ?? toDateKey(new Date(editing.created_at)));
      setTargetDate(editing.target_date ?? "");
      setSuccessCriteria(editing.success_criteria ?? "");
      setReminder(editing.reminder_frequency ?? "none");
      setStatus(editing.status);
      setProgress(editing.progress);
      setMilestones(editing.milestones ?? []);
      setLinkedTaskIds(
        availableTasks.filter((t) => t.goal_id === editing.id).map((t) => t.id)
      );
    } else {
      setTitle("");
      setDescription("");
      setCategory("Personal");
      setPriority("medium");
      setStartDate(toDateKey());
      setTargetDate("");
      setSuccessCriteria("");
      setReminder("weekly");
      setStatus("active");
      setProgress(0);
      setMilestones([]);
      setLinkedTaskIds([]);
    }
    setMilestoneDraft("");
    setMilestoneDue("");
    setError(null);
  }, [open, editing, availableTasks]);

  const addMilestone = () => {
    const clean = milestoneDraft.trim();
    if (!clean) return;
    setMilestones((prev) => [
      ...prev,
      {
        id: createId(),
        title: clean,
        completed: false,
        due_date: milestoneDue || null,
      },
    ]);
    setMilestoneDraft("");
    setMilestoneDue("");
  };

  const shiftMilestone = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= milestones.length) return;
    const next = [...milestones];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setMilestones(next);
  };

  const linkableTasks = React.useMemo(
    () =>
      availableTasks.filter(
        (t) => !t.goal_id || (editing && t.goal_id === editing.id)
      ),
    [availableTasks, editing]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Please enter a goal title.");
      return;
    }
    if (startDate && targetDate && targetDate < startDate) {
      setError("Target completion date must be on or after the start date.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSave({
        title,
        description,
        category,
        priority,
        start_date: startDate || null,
        target_date: targetDate || null,
        success_criteria: successCriteria,
        reminder_frequency: reminder,
        status,
        progress,
        milestones,
        linked_task_ids: linkedTaskIds,
      });
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save goal.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit goal" : "Create a new goal"}</DialogTitle>
          <DialogDescription>
            Define clear success criteria, milestones, and deadlines to stay on track.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="goal-title">Goal title *</Label>
            <Input
              id="goal-title"
              placeholder="e.g. Launch my personal portfolio"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              autoFocus
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="goal-desc">Description (optional)</Label>
            <Textarea
              id="goal-desc"
              placeholder="Why does this goal matter to you?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="min-h-[68px]"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="goal-category">Category</Label>
              <select
                id="goal-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="eos-inset h-9 w-full rounded-lg px-3 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {GOAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="goal-reminder">Reminder check-ins</Label>
              <select
                id="goal-reminder"
                value={reminder}
                onChange={(e) => setReminder(e.target.value as GoalReminder)}
                className="eos-inset h-9 w-full rounded-lg px-3 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="none">No reminders</option>
                <option value="daily">Daily check-in</option>
                <option value="weekly">Weekly check-in</option>
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="goal-start">Start date</Label>
              <Input
                id="goal-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="goal-target">Target completion date</Label>
              <Input
                id="goal-target"
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="text-xs"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col space-y-2">
              <Label>Priority</Label>
              <div className="eos-inset flex w-fit gap-1 rounded-xl p-1">
                {GOAL_PRIORITIES.map((p) => (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => setPriority(p.value)}
                    className={cn(
                      "rounded-lg px-2.5 py-1 text-xs font-medium transition-all",
                      priority === p.value
                        ? "eos-btn-raised text-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col space-y-2">
              <Label>Status</Label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as GoalStatus)}
                aria-label="Goal status"
                className="eos-inset h-9 w-full rounded-lg px-3 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="active">Active</option>
                <option value="paused">Paused</option>
                <option value="completed">Completed</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="goal-criteria">Success criteria (optional)</Label>
            <Input
              id="goal-criteria"
              placeholder="e.g. Published live with 3 case studies"
              value={successCriteria}
              onChange={(e) => setSuccessCriteria(e.target.value)}
              maxLength={200}
            />
          </div>

          {/* Milestones */}
          <div className="space-y-2">
            <Label>Milestones (auto-calculates progress)</Label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                placeholder="Add a milestone..."
                value={milestoneDraft}
                onChange={(e) => setMilestoneDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addMilestone();
                  }
                }}
                className="h-8 flex-1 text-xs"
              />
              <Input
                type="date"
                value={milestoneDue}
                onChange={(e) => setMilestoneDue(e.target.value)}
                aria-label="Milestone deadline"
                className="h-8 text-xs sm:w-36"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 shrink-0"
                onClick={addMilestone}
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </Button>
            </div>
            {milestones.length > 0 && (
              <ul className="space-y-1.5 pt-1 max-h-40 overflow-y-auto">
                {milestones.map((m, idx) => (
                  <li
                    key={m.id}
                    className="eos-inset flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs"
                  >
                    <input
                      type="checkbox"
                      checked={m.completed}
                      onChange={() =>
                        setMilestones((prev) =>
                          prev.map((x) =>
                            x.id === m.id ? { ...x, completed: !x.completed } : x
                          )
                        )
                      }
                      className="accent-emerald-500"
                    />
                    <span
                      className={cn(
                        "flex-1 truncate text-foreground",
                        m.completed && "line-through opacity-60"
                      )}
                    >
                      {m.title}
                    </span>
                    {m.due_date && (
                      <span className="text-[10px] text-muted-foreground tabular-nums">
                        {m.due_date}
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={idx === 0}
                      aria-label="Move milestone up"
                      onClick={() => shiftMilestone(idx, -1)}
                      className="text-muted-foreground hover:text-foreground disabled:opacity-30"
                    >
                      <ChevronUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === milestones.length - 1}
                      aria-label="Move milestone down"
                      onClick={() => shiftMilestone(idx, 1)}
                      className="text-muted-foreground hover:text-foreground disabled:opacity-30"
                    >
                      <ChevronDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${m.title}`}
                      onClick={() =>
                        setMilestones((prev) => prev.filter((x) => x.id !== m.id))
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

          {/* Link existing planner tasks */}
          {linkableTasks.length > 0 && (
            <div className="space-y-2">
              <Label>Linked planner tasks ({linkedTaskIds.length})</Label>
              <div className="eos-inset max-h-32 overflow-y-auto rounded-xl p-2 space-y-1">
                {linkableTasks.map((task) => {
                  const checked = linkedTaskIds.includes(task.id);
                  return (
                    <label
                      key={task.id}
                      className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-xs hover:bg-accent/50"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setLinkedTaskIds((prev) =>
                            checked
                              ? prev.filter((id) => id !== task.id)
                              : [...prev, task.id]
                          )
                        }
                        className="accent-emerald-500"
                      />
                      <span
                        className={cn(
                          "truncate text-foreground",
                          task.completed && "line-through opacity-55"
                        )}
                      >
                        {task.title}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {milestones.length === 0 && linkedTaskIds.length === 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <Label htmlFor="goal-progress">Manual progress</Label>
                <span className="font-semibold tabular-nums text-foreground">
                  {progress}%
                </span>
              </div>
              <input
                id="goal-progress"
                type="range"
                min={0}
                max={100}
                step={5}
                value={progress}
                onChange={(e) => setProgress(Number(e.target.value))}
                className="w-full accent-emerald-500"
              />
            </div>
          )}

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
              {saving ? "Saving..." : editing ? "Save changes" : "Create goal"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
