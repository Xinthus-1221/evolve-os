"use client";

import * as React from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Clock, Lock, Plus, X } from "lucide-react";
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
import { db, ensureDefaultCategories } from "@/lib/db";
import { WEEKDAY_LABELS } from "@/lib/date";
import { cn } from "@/lib/utils";
import { HABIT_COLORS, getHabitColorMeta } from "@/features/habits/habit-utils";
import {
  createHabitCategory,
  type HabitInput,
} from "@/features/habits/habit-service";
import type { Habit, HabitColor, Weekday } from "@/types";

interface HabitFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editing?: Habit | null;
  onSave: (input: HabitInput) => Promise<void>;
}

const HOUR_PRESETS = [0.25, 0.5, 1, 1.5, 2];

export function HabitFormDialog({
  open,
  onOpenChange,
  editing,
  onSave,
}: HabitFormDialogProps) {
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [category, setCategory] = React.useState("Health");
  const [targetHours, setTargetHours] = React.useState("");
  const [scheduleType, setScheduleType] = React.useState<"daily" | "custom">("daily");
  const [scheduleDays, setScheduleDays] = React.useState<Weekday[]>([1, 2, 3, 4, 5]);

  // Custom category inline creator
  const [addingCategory, setAddingCategory] = React.useState(false);
  const [newCategoryName, setNewCategoryName] = React.useState("");
  const [newCategoryColor, setNewCategoryColor] = React.useState<HabitColor>("violet");

  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const categories = useLiveQuery(
    async () => {
      const list = await db.habit_categories.toArray();
      return list.sort((a, b) => {
        if (a.is_default !== b.is_default) return a.is_default ? -1 : 1;
        return a.created_at.localeCompare(b.created_at);
      });
    },
    []
  );

  React.useEffect(() => {
    void ensureDefaultCategories();
  }, []);

  React.useEffect(() => {
    if (!open) return;
    void ensureDefaultCategories();
    if (editing) {
      setTitle(editing.title);
      setDescription(editing.description);
      setCategory(editing.category || "Health");
      setTargetHours(
        editing.target_hours !== null && editing.target_hours !== undefined
          ? String(editing.target_hours)
          : ""
      );
      setScheduleType(editing.schedule_type);
      setScheduleDays(
        editing.schedule_days.length > 0 ? editing.schedule_days : [1, 2, 3, 4, 5]
      );
    } else {
      setTitle("");
      setDescription("");
      setCategory("Health");
      setTargetHours("");
      setScheduleType("daily");
      setScheduleDays([1, 2, 3, 4, 5]);
    }
    setAddingCategory(false);
    setNewCategoryName("");
    setError(null);
  }, [open, editing]);

  const selectedCategoryObj = React.useMemo(
    () =>
      (categories ?? []).find(
        (c) => c.name.toLowerCase() === category.toLowerCase()
      ) ?? null,
    [categories, category]
  );

  // Color is strictly bound to the selected category
  const lockedColor: HabitColor =
    selectedCategoryObj?.color ?? editing?.color ?? "emerald";
  const lockedColorMeta = getHabitColorMeta(lockedColor);

  const toggleDay = (day: Weekday) => {
    setScheduleDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort()
    );
  };

  const handleAddCategory = async () => {
    const clean = newCategoryName.trim();
    if (!clean) {
      setError("Enter a category name.");
      return;
    }
    setError(null);
    const created = await createHabitCategory(clean, newCategoryColor);
    setCategory(created.name);
    setNewCategoryName("");
    setAddingCategory(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Please enter a habit name.");
      return;
    }
    const parsedHours = targetHours.trim() === "" ? null : Number(targetHours);
    if (
      parsedHours !== null &&
      (Number.isNaN(parsedHours) || parsedHours < 0 || parsedHours > 24)
    ) {
      setError("Hours must be between 0 and 24.");
      return;
    }
    if (scheduleType === "custom" && scheduleDays.length === 0) {
      setError("Select at least one weekday.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSave({
        title,
        description,
        color: lockedColor,
        category: selectedCategoryObj?.name ?? category,
        target_hours: parsedHours && parsedHours > 0 ? parsedHours : null,
        schedule_type: scheduleType,
        schedule_days: scheduleDays,
      });
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save habit. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit habit" : "Create a new habit"}</DialogTitle>
          <DialogDescription>
            Assign a category (with a fixed color) and optional daily time target.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Name */}
          <div className="space-y-1.5">
            <Label htmlFor="habit-title">Habit name</Label>
            <Input
              id="habit-title"
              placeholder="e.g. Read 20 pages"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={80}
              autoFocus
            />
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <Label htmlFor="habit-description">Cue or notes (optional)</Label>
            <Textarea
              id="habit-description"
              placeholder="e.g. After morning coffee, read one chapter"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="min-h-[70px]"
              maxLength={240}
            />
          </div>

          {/* Category (with fixed color per category) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label>Category</Label>
              <button
                type="button"
                onClick={() => setAddingCategory((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
              >
                {addingCategory ? (
                  <>
                    <X className="h-3 w-3" />
                    Close
                  </>
                ) : (
                  <>
                    <Plus className="h-3 w-3" />
                    Custom category
                  </>
                )}
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(categories ?? []).map((cat) => {
                const meta = getHabitColorMeta(cat.color);
                const selected = cat.name.toLowerCase() === category.toLowerCase();
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setCategory(cat.name)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-all",
                      selected
                        ? `${meta.soft} ${meta.text} border-current/30 ring-1 ${meta.ring}`
                        : "eos-inset border-transparent text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <span className={cn("h-2 w-2 rounded-full", meta.swatch)} />
                    {cat.name}
                  </button>
                );
              })}
            </div>

            {/* Inline custom category creator */}
            {addingCategory && (
              <div className="eos-inset space-y-2.5 rounded-xl p-3">
                <div className="flex items-center gap-2">
                  <Input
                    placeholder="e.g. Fitness, Coding, Finance"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    maxLength={28}
                    className="h-8 text-xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    className="h-8 shrink-0"
                    onClick={handleAddCategory}
                  >
                    Add
                  </Button>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-muted-foreground">
                    Fixed color:
                  </span>
                  <div className="flex items-center gap-2">
                    {HABIT_COLORS.map((c) => {
                      const selected = newCategoryColor === c.value;
                      return (
                        <button
                          key={c.value}
                          type="button"
                          aria-label={c.label}
                          aria-pressed={selected}
                          onClick={() => setNewCategoryColor(c.value)}
                          className={cn(
                            "flex h-6 w-6 items-center justify-center rounded-full transition-transform",
                            selected &&
                              `ring-2 ring-offset-2 ring-offset-background scale-105 ${c.ring}`
                          )}
                        >
                          <span className={cn("h-4 w-4 rounded-full", c.swatch)} />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Locked category color indicator */}
            <div className="flex items-center gap-2 pt-0.5 text-[11px] text-muted-foreground">
              <span
                className={cn("h-2.5 w-2.5 rounded-full shrink-0", lockedColorMeta.swatch)}
              />
              <Lock className="h-3 w-3 shrink-0 opacity-75" />
              <span>
                Color locked to <strong className="font-medium text-foreground">{selectedCategoryObj?.name ?? category}</strong>{" "}
                ({lockedColorMeta.label}) for consistency across this category.
              </span>
            </div>
          </div>

          {/* Time spent / target hours */}
          <div className="space-y-2">
            <Label htmlFor="habit-hours" className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-muted-foreground" />
              Time per session (hours, optional)
            </Label>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                id="habit-hours"
                type="number"
                step="any"
                min="0"
                max="24"
                placeholder="e.g. 1"
                value={targetHours}
                onChange={(e) => setTargetHours(e.target.value)}
                className="w-28"
              />
              <div className="flex flex-wrap items-center gap-1.5">
                {HOUR_PRESETS.map((val) => {
                  const active = Number(targetHours) === val;
                  return (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setTargetHours(active ? "" : String(val))}
                      className={cn(
                        "rounded-lg px-2.5 py-1 text-[11px] font-medium transition-all",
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
          </div>

          {/* Schedule (fixed stacking layout) */}
          <div className="flex flex-col space-y-2">
            <Label>Schedule</Label>
            <div className="eos-inset flex w-fit items-center gap-1 rounded-xl p-1">
              <button
                type="button"
                onClick={() => setScheduleType("daily")}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-medium transition-all",
                  scheduleType === "daily"
                    ? "eos-btn-raised text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Every day
              </button>
              <button
                type="button"
                onClick={() => setScheduleType("custom")}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-medium transition-all",
                  scheduleType === "custom"
                    ? "eos-btn-raised text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Selected days
              </button>
            </div>

            {scheduleType === "custom" && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {WEEKDAY_LABELS.map((day) => {
                  const selected = scheduleDays.includes(day.value);
                  return (
                    <button
                      key={day.value}
                      type="button"
                      onClick={() => toggleDay(day.value)}
                      aria-pressed={selected}
                      aria-label={day.label}
                      className={cn(
                        "h-8 w-10 rounded-lg text-xs font-medium transition-all",
                        selected
                          ? "eos-btn-primary"
                          : "eos-inset text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {day.label}
                    </button>
                  );
                })}
              </div>
            )}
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
              {saving ? "Saving..." : editing ? "Save changes" : "Create habit"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
