"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  addDays,
  formatShortDate,
  formatShortWeekday,
  getMonthDays,
  getMonthName,
  toDateKey,
} from "@/lib/date";
import { cn } from "@/lib/utils";
import { rescheduleTask } from "@/features/planner/task-service";
import { toast } from "@/stores/toast-store";
import type { Task } from "@/types";

interface PlannerCalendarProps {
  tasks: Task[];
  onSelectTask: (task: Task) => void;
}

export function PlannerCalendar({ tasks, onSelectTask }: PlannerCalendarProps) {
  const todayKey = React.useMemo(() => toDateKey(), []);
  const [mode, setMode] = React.useState<"daily" | "weekly" | "monthly">("weekly");
  const [anchorDate, setAnchorDate] = React.useState(todayKey);
  const [dragOverDate, setDragOverDate] = React.useState<string | null>(null);

  const tasksByDate = React.useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const t of tasks) {
      if (!t.due_date) continue;
      const list = map.get(t.due_date) ?? [];
      list.push(t);
      map.set(t.due_date, list);
    }
    return map;
  }, [tasks]);

  const shift = (delta: number) => {
    if (mode === "daily") setAnchorDate((d) => addDays(d, delta));
    else if (mode === "weekly") setAnchorDate((d) => addDays(d, delta * 7));
    else {
      const [y, m] = anchorDate.split("-").map(Number);
      const next = new Date(y, m - 1 + delta, 1, 12, 0, 0);
      setAnchorDate(toDateKey(next));
    }
  };

  const handleDrop = async (e: React.DragEvent, dateKey: string) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData("text/task-id");
    setDragOverDate(null);
    if (!taskId) return;
    await rescheduleTask(taskId, dateKey);
    toast("Task rescheduled", {
      description: `Moved to ${formatShortDate(dateKey)}`,
      variant: "success",
    });
  };

  const [y, m] = anchorDate.split("-").map(Number);
  const monthDays = getMonthDays(y, m - 1);
  const weekDays = Array.from({ length: 7 }, (_, i) =>
    addDays(anchorDate, i - 3)
  );

  const heading =
    mode === "daily"
      ? formatShortDate(anchorDate)
      : mode === "weekly"
        ? `${formatShortDate(weekDays[0])} – ${formatShortDate(weekDays[6])}`
        : `${getMonthName(m - 1)} ${y}`;

  return (
    <div className="eos-surface rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="eos-inset inline-flex items-center gap-1 rounded-full p-1">
            <button
              type="button"
              aria-label="Previous"
              onClick={() => shift(-1)}
              className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[140px] text-center text-xs font-semibold text-foreground">
              {heading}
            </span>
            <button
              type="button"
              aria-label="Next"
              onClick={() => shift(1)}
              className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => setAnchorDate(todayKey)}
            className="eos-btn-raised rounded-full px-3 py-1.5 text-xs font-medium text-foreground"
          >
            Today
          </button>
        </div>

        <div className="eos-inset inline-flex gap-1 rounded-full p-1">
          {(["daily", "weekly", "monthly"] as const).map((view) => (
            <button
              key={view}
              type="button"
              onClick={() => setMode(view)}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-medium capitalize transition-all",
                mode === view
                  ? "eos-btn-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {view}
            </button>
          ))}
        </div>
      </div>

      {/* Daily */}
      {mode === "daily" && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOverDate(anchorDate);
          }}
          onDragLeave={() => setDragOverDate(null)}
          onDrop={(e) => void handleDrop(e, anchorDate)}
          className={cn(
            "eos-inset min-h-[180px] rounded-xl p-4 space-y-2",
            dragOverDate === anchorDate && "ring-2 ring-primary"
          )}
        >
          {(tasksByDate.get(anchorDate) ?? []).length === 0 ? (
            <p className="text-xs text-muted-foreground py-8 text-center">
              No tasks scheduled for {formatShortDate(anchorDate)}.
            </p>
          ) : (
            (tasksByDate.get(anchorDate) ?? []).map((task) => (
              <button
                key={task.id}
                type="button"
                draggable
                onDragStart={(e) => e.dataTransfer.setData("text/task-id", task.id)}
                onClick={() => onSelectTask(task)}
                className="eos-surface flex w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-left text-xs hover:border-primary/40"
              >
                <span
                  className={cn(
                    "font-medium text-foreground truncate",
                    task.completed && "line-through opacity-55"
                  )}
                >
                  {task.start_time ? `${task.start_time} · ` : ""}
                  {task.title}
                </span>
                <span className="capitalize text-[10px] text-muted-foreground">
                  {task.priority}
                </span>
              </button>
            ))
          )}
        </div>
      )}

      {/* Weekly */}
      {mode === "weekly" && (
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-7">
          {weekDays.map((dateKey) => {
            const list = tasksByDate.get(dateKey) ?? [];
            const isToday = dateKey === todayKey;
            return (
              <div
                key={dateKey}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverDate(dateKey);
                }}
                onDragLeave={() => setDragOverDate(null)}
                onDrop={(e) => void handleDrop(e, dateKey)}
                className={cn(
                  "eos-inset min-h-[150px] rounded-xl p-2.5 space-y-2 transition-all",
                  isToday && "border-primary/45",
                  dragOverDate === dateKey && "ring-2 ring-primary"
                )}
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span
                    className={cn(
                      "font-semibold",
                      isToday ? "text-primary" : "text-muted-foreground"
                    )}
                  >
                    {formatShortWeekday(dateKey)}
                  </span>
                  <span className="font-semibold tabular-nums text-foreground">
                    {dateKey.slice(-2)}
                  </span>
                </div>
                <div className="space-y-1.5">
                  {list.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      draggable
                      onDragStart={(e) =>
                        e.dataTransfer.setData("text/task-id", t.id)
                      }
                      onClick={() => onSelectTask(t)}
                      className={cn(
                        "block w-full truncate rounded-lg border border-border/70 bg-card px-2 py-1 text-left text-[11px] font-medium text-foreground hover:border-primary/40",
                        t.completed && "line-through opacity-55"
                      )}
                    >
                      {t.title}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Monthly */}
      {mode === "monthly" && (
        <div className="grid grid-cols-7 gap-1.5">
          {monthDays.map((day) => {
            const list = tasksByDate.get(day.dateKey) ?? [];
            const isToday = day.dateKey === todayKey;
            return (
              <div
                key={day.dateKey}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverDate(day.dateKey);
                }}
                onDragLeave={() => setDragOverDate(null)}
                onDrop={(e) => void handleDrop(e, day.dateKey)}
                className={cn(
                  "eos-inset min-h-[76px] rounded-lg p-1.5 space-y-1 transition-all",
                  isToday && "border-primary/50",
                  dragOverDate === day.dateKey && "ring-2 ring-primary"
                )}
              >
                <div
                  className={cn(
                    "text-[10px] font-semibold tabular-nums",
                    isToday ? "text-primary" : "text-muted-foreground"
                  )}
                >
                  {day.day}
                </div>
                {list.slice(0, 2).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    draggable
                    onDragStart={(e) =>
                      e.dataTransfer.setData("text/task-id", t.id)
                    }
                    onClick={() => onSelectTask(t)}
                    className={cn(
                      "block w-full truncate rounded bg-primary/15 px-1 py-0.5 text-left text-[9px] font-medium text-foreground",
                      t.completed && "line-through opacity-55"
                    )}
                  >
                    {t.title}
                  </button>
                ))}
                {list.length > 2 && (
                  <div className="text-[9px] text-muted-foreground">
                    +{list.length - 2} more
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <p className="text-[11px] text-muted-foreground">
        Tip: Drag any task onto another day to reschedule it.
      </p>
    </div>
  );
}
