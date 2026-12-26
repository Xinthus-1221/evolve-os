"use client";

import * as React from "react";
import { Clock } from "lucide-react";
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
import { formatShortDate } from "@/lib/date";
import { cn } from "@/lib/utils";
import { formatHours, getHabitColorMeta } from "@/features/habits/habit-utils";
import type { Habit } from "@/types";

interface LogTimeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  habit: Habit | null;
  dateKey: string;
  onConfirm: (hoursSpent: number) => Promise<void>;
}

const BASE_PRESETS = [0.25, 0.5, 1, 1.5, 2];

export function LogTimeDialog({
  open,
  onOpenChange,
  habit,
  dateKey,
  onConfirm,
}: LogTimeDialogProps) {
  const [hours, setHours] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!open || !habit) return;
    setHours(
      habit.target_hours !== null && habit.target_hours !== undefined
        ? String(habit.target_hours)
        : "1"
    );
    setError(null);
  }, [open, habit]);

  if (!habit) return null;

  const colorMeta = getHabitColorMeta(habit.color);
  const targetLabel = formatHours(habit.target_hours);
  const presets = Array.from(
    new Set(
      habit.target_hours && habit.target_hours > 0
        ? [habit.target_hours, ...BASE_PRESETS]
        : BASE_PRESETS
    )
  ).sort((a, b) => a - b);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(hours);
    if (hours.trim() === "" || Number.isNaN(parsed) || parsed <= 0 || parsed > 24) {
      setError("Enter a value between 0.01 and 24 hours.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onConfirm(parsed);
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className={cn("h-2.5 w-2.5 rounded-full shrink-0", colorMeta.swatch)} />
            Log time spent
          </DialogTitle>
          <DialogDescription>
            How long did you spend on <strong className="font-medium text-foreground">{habit.title}</strong> on {formatShortDate(dateKey)}?
            {targetLabel ? ` (Goal: ${targetLabel})` : ""}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="log-hours-input" className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-muted-foreground" />
              Hours spent
            </Label>
            <Input
              id="log-hours-input"
              type="number"
              step="any"
              min="0"
              max="24"
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              autoFocus
            />
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {presets.map((val) => {
                const active = Number(hours) === val;
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setHours(String(val))}
                    className={cn(
                      "rounded-lg px-2.5 py-1 text-xs font-medium transition-all",
                      active
                        ? "eos-btn-primary"
                        : "eos-inset text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {val}h
                  </button>
                );
              })}
            </div>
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
              {saving ? "Saving..." : "Log & complete"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
