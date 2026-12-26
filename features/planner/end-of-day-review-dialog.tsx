"use client";

import * as React from "react";
import { ArrowRight, CheckCircle2, Sparkles } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ProgressBar } from "@/components/ui/progress";
import { addDays, formatShortDate, toDateKey } from "@/lib/date";
import { rescheduleTask } from "@/features/planner/task-service";
import { createJournalEntry } from "@/features/journal/journal-service";
import { toast } from "@/stores/toast-store";
import type { Task } from "@/types";

interface EndOfDayReviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tasks: Task[];
}

export function EndOfDayReviewDialog({
  open,
  onOpenChange,
  tasks,
}: EndOfDayReviewDialogProps) {
  const todayKey = toDateKey();
  const tomorrowKey = addDays(todayKey, 1);
  const [reflection, setReflection] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const todayTasks = tasks.filter((t) => t.due_date === todayKey);
  const completed = todayTasks.filter((t) => t.completed);
  const unfinished = todayTasks.filter((t) => !t.completed);
  const pct =
    todayTasks.length > 0
      ? Math.round((completed.length / todayTasks.length) * 100)
      : 0;

  const handleMoveAllTomorrow = async () => {
    for (const task of unfinished) {
      await rescheduleTask(task.id, tomorrowKey);
    }
    toast(`Moved ${unfinished.length} task(s) to tomorrow`, {
      variant: "success",
    });
  };

  const handleSaveReview = async () => {
    if (!reflection.trim()) {
      onOpenChange(false);
      return;
    }
    setSaving(true);
    try {
      await createJournalEntry({
        title: `Daily Review · ${formatShortDate(todayKey)}`,
        content: [
          `Completed **${completed.length}/${todayTasks.length}** tasks today (${pct}%).`,
          "",
          reflection.trim(),
        ].join("\n"),
        mood: pct >= 70 ? "grateful" : "reflective",
        date: todayKey,
        template: "evening",
        tags: ["review"],
      });
      toast("Daily review saved to Journal", { variant: "success" });
      setReflection("");
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            End-of-Day Review
          </DialogTitle>
          <DialogDescription>
            {formatShortDate(todayKey)} · Celebrate wins and prepare tomorrow with clarity.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Summary */}
          <div className="eos-inset rounded-xl p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Today&apos;s completion</span>
              <span className="font-semibold text-foreground tabular-nums">
                {completed.length}/{todayTasks.length} ({pct}%)
              </span>
            </div>
            <ProgressBar value={pct} label="Daily review progress" />
          </div>

          {/* Completed */}
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-foreground">
              Completed ({completed.length})
            </p>
            {completed.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No tasks marked completed today.
              </p>
            ) : (
              <ul className="space-y-1 max-h-28 overflow-y-auto">
                {completed.map((t) => (
                  <li
                    key={t.id}
                    className="flex items-center gap-2 text-xs text-foreground/85"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-primary shrink-0" />
                    <span className="truncate">{t.title}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Unfinished */}
          {unfinished.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-foreground">
                  Unfinished ({unfinished.length})
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-[11px]"
                  onClick={handleMoveAllTomorrow}
                >
                  Move all to tomorrow
                  <ArrowRight className="h-3 w-3" />
                </Button>
              </div>
              <ul className="space-y-1.5 max-h-32 overflow-y-auto">
                {unfinished.map((t) => (
                  <li
                    key={t.id}
                    className="eos-inset flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs"
                  >
                    <span className="truncate text-foreground">{t.title}</span>
                    <button
                      type="button"
                      onClick={() => void rescheduleTask(t.id, tomorrowKey)}
                      className="shrink-0 text-[11px] font-medium text-primary hover:underline"
                    >
                      Tomorrow
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Reflection saved to Journal */}
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-foreground">
              Reflection (saves to your Journal)
            </p>
            <Textarea
              placeholder="What went well today? What's your #1 priority tomorrow?"
              value={reflection}
              onChange={(e) => setReflection(e.target.value)}
              className="min-h-[85px] text-xs"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button size="sm" disabled={saving} onClick={handleSaveReview}>
            {saving ? "Saving..." : reflection.trim() ? "Save to Journal" : "Done"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
