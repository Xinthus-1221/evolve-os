"use client";

import * as React from "react";
import {
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  GripVertical,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { isHabitScheduledOn, type MonthDayMeta } from "@/lib/date";
import { cn } from "@/lib/utils";
import { formatHours, getHabitColorMeta } from "@/features/habits/habit-utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Habit } from "@/types";

interface HabitMatrixTableProps {
  habits: Habit[];
  monthDays: MonthDayMeta[];
  completedMap: Map<string, Set<string>>;
  hoursMap?: Map<string, number>;
  todayKey: string;
  highlightToday?: boolean;
  onToggle: (habit: Habit, dateKey: string) => void;
  onAddHabit?: () => void;
  onReorder?: (orderedIds: string[]) => void;
  onEdit: (habit: Habit) => void;
  onArchiveToggle: (habit: Habit) => void;
  onDelete: (habit: Habit) => void;
}

const WEEK_STYLES: Record<
  number,
  {
    headerBg: string;
    border: string;
    checkedBg: string;
    crossText: string;
    colTint: string;
  }
> = {
  1: {
    headerBg: "bg-emerald-500/18 dark:bg-emerald-500/16",
    border: "border-emerald-600/55 dark:border-emerald-400/45",
    checkedBg:
      "bg-emerald-600 text-white border-emerald-600 dark:bg-emerald-400 dark:text-slate-950 dark:border-emerald-400",
    crossText: "text-emerald-600/80 dark:text-emerald-400/75",
    colTint: "bg-emerald-500/[0.03]",
  },
  2: {
    headerBg: "bg-cyan-500/18 dark:bg-cyan-500/16",
    border: "border-cyan-600/55 dark:border-cyan-400/45",
    checkedBg:
      "bg-cyan-600 text-white border-cyan-600 dark:bg-cyan-400 dark:text-slate-950 dark:border-cyan-400",
    crossText: "text-cyan-600/80 dark:text-cyan-400/75",
    colTint: "bg-cyan-500/[0.03]",
  },
  3: {
    headerBg: "bg-sky-500/18 dark:bg-sky-500/16",
    border: "border-sky-600/55 dark:border-sky-400/45",
    checkedBg:
      "bg-sky-600 text-white border-sky-600 dark:bg-sky-400 dark:text-slate-950 dark:border-sky-400",
    crossText: "text-sky-600/80 dark:text-sky-400/75",
    colTint: "bg-sky-500/[0.03]",
  },
  4: {
    headerBg: "bg-violet-500/20 dark:bg-violet-500/18",
    border: "border-violet-600/55 dark:border-violet-400/45",
    checkedBg:
      "bg-violet-600 text-white border-violet-600 dark:bg-violet-400 dark:text-slate-950 dark:border-violet-400",
    crossText: "text-violet-600/80 dark:text-violet-400/75",
    colTint: "bg-violet-500/[0.03]",
  },
  5: {
    headerBg: "bg-rose-500/18 dark:bg-rose-500/16",
    border: "border-rose-500/55 dark:border-rose-400/45",
    checkedBg:
      "bg-rose-500 text-white border-rose-500 dark:bg-rose-400 dark:text-slate-950 dark:border-rose-400",
    crossText: "text-rose-500/80 dark:text-rose-400/75",
    colTint: "bg-rose-500/[0.03]",
  },
};

export function HabitMatrixTable({
  habits,
  monthDays,
  completedMap,
  hoursMap,
  onToggle,
  onAddHabit,
  onReorder,
  onEdit,
  onArchiveToggle,
  onDelete,
}: HabitMatrixTableProps) {
  const [draggingId, setDraggingId] = React.useState<string | null>(null);
  const [dragOverId, setDragOverId] = React.useState<string | null>(null);

  const moveHabit = (fromId: string, toId: string) => {
    if (!onReorder || fromId === toId) return;
    const ids = habits.map((h) => h.id);
    const fromIndex = ids.indexOf(fromId);
    const toIndex = ids.indexOf(toId);
    if (fromIndex === -1 || toIndex === -1) return;
    ids.splice(fromIndex, 1);
    ids.splice(toIndex, 0, fromId);
    onReorder(ids);
  };

  const shiftHabit = (index: number, delta: -1 | 1) => {
    if (!onReorder) return;
    const target = index + delta;
    if (target < 0 || target >= habits.length) return;
    const ids = habits.map((h) => h.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(target, 0, moved);
    onReorder(ids);
  };
  const weeks = React.useMemo(() => {
    const groups: { weekNumber: number; days: MonthDayMeta[] }[] = [];
    for (const day of monthDays) {
      let group = groups.find((g) => g.weekNumber === day.weekNumber);
      if (!group) {
        group = { weekNumber: day.weekNumber, days: [] };
        groups.push(group);
      }
      group.days.push(day);
    }
    return groups;
  }, [monthDays]);

  return (
    <div className="eos-surface overflow-hidden rounded-2xl">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[920px] border-collapse text-left">
          <thead>
            {/* Row 1: Grouped Week headers */}
            <tr className="border-b border-border">
              <th
                scope="col"
                className="sticky left-0 z-20 w-[170px] min-w-[155px] border-r border-border bg-card/95 px-2 py-2.5 text-center text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground backdrop-blur-md"
              >
                Habits
              </th>
              {weeks.map((week) => {
                const style = WEEK_STYLES[week.weekNumber] ?? WEEK_STYLES[1];
                return (
                  <th
                    key={week.weekNumber}
                    colSpan={week.days.length}
                    scope="colgroup"
                    className={cn(
                      "border-r-2 border-slate-300/80 dark:border-white/15 px-0.5 py-2.5 text-center text-[10px] font-semibold uppercase tracking-[0.12em] text-foreground/90",
                      style.headerBg
                    )}
                  >
                    Week {week.weekNumber}
                  </th>
                );
              })}
              <th
                scope="col"
                className="w-[116px] min-w-[110px] bg-violet-500/15 px-2.5 py-2.5 text-center text-[10px] font-semibold uppercase tracking-[0.12em] text-foreground/90"
              >
                Progress
              </th>
            </tr>

            {/* Row 2: Individual Day numbers */}
            <tr className="border-b border-border bg-muted/25">
              <th
                scope="col"
                className="sticky left-0 z-20 border-r border-border bg-card/95 px-2 py-2 text-center text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground backdrop-blur-md"
              >
                Days
              </th>
              {monthDays.map((day, idx) => {
                const isWeekEnd =
                  day.day % 7 === 0 || idx === monthDays.length - 1;
                const isWeekStart = day.day > 1 && day.day % 7 === 1;
                const style = WEEK_STYLES[day.weekNumber] ?? WEEK_STYLES[1];
                return (
                  <th
                    key={day.dateKey}
                    scope="col"
                    className={cn(
                      "w-[25px] min-w-[24px] px-0 py-2 text-center align-middle",
                      style.colTint,
                      isWeekStart && "pl-1",
                      isWeekEnd &&
                        "pr-1 border-r-2 border-slate-300/80 dark:border-white/15"
                    )}
                  >
                    <div className="flex flex-col items-center leading-tight">
                      <span
                        className={cn(
                          "text-[9px] font-semibold",
                          day.isWeekend
                            ? "text-aurora-cyan"
                            : "text-muted-foreground/80"
                        )}
                      >
                        {day.weekdayShort}
                      </span>
                      <span
                        className={cn(
                          "mt-0.5 text-[10px] font-semibold tabular-nums",
                          day.isWeekend
                            ? "text-aurora-cyan"
                            : "text-foreground/85"
                        )}
                      >
                        {day.day}
                      </span>
                    </div>
                  </th>
                );
              })}
              <th
                scope="col"
                className="px-2.5 py-2 text-center text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground"
              >
                Done
              </th>
            </tr>
          </thead>

          <tbody>
            {habits.map((habit, rowIndex) => {
              const colorMeta = getHabitColorMeta(habit.color);
              const hoursLabel = formatHours(habit.target_hours);
              const completedSet = completedMap.get(habit.id) ?? new Set<string>();
              const isDragging = draggingId === habit.id;
              const isDragOver =
                dragOverId === habit.id && draggingId !== null && draggingId !== habit.id;

              let scheduledInMonth = 0;
              let completedInMonth = 0;
              for (const d of monthDays) {
                if (
                  isHabitScheduledOn(
                    habit.schedule_type,
                    habit.schedule_days,
                    d.dateKey
                  )
                ) {
                  scheduledInMonth++;
                  if (completedSet.has(d.dateKey)) completedInMonth++;
                }
              }
              const pct =
                scheduledInMonth > 0
                  ? Math.round((completedInMonth / scheduledInMonth) * 100)
                  : 0;

              return (
                <tr
                  key={habit.id}
                  draggable={Boolean(onReorder)}
                  onDragStart={(e) => {
                    if (!onReorder) return;
                    setDraggingId(habit.id);
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", habit.id);
                  }}
                  onDragOver={(e) => {
                    if (!onReorder || !draggingId || draggingId === habit.id) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    if (dragOverId !== habit.id) setDragOverId(habit.id);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const sourceId =
                      draggingId || e.dataTransfer.getData("text/plain");
                    if (sourceId && sourceId !== habit.id) {
                      moveHabit(sourceId, habit.id);
                    }
                    setDraggingId(null);
                    setDragOverId(null);
                  }}
                  onDragEnd={() => {
                    setDraggingId(null);
                    setDragOverId(null);
                  }}
                  className={cn(
                    "group border-b border-border/60 last:border-b-0 transition-all hover:bg-accent/25",
                    isDragging && "opacity-45",
                    isDragOver && "border-t-2 border-t-primary bg-brand-soft/40"
                  )}
                >
                  {/* Sticky habit title */}
                  <td className="sticky left-0 z-10 border-r border-border bg-card/95 px-2 py-2 backdrop-blur-md">
                    <div className="flex items-center gap-1.5">
                      <span
                        title={onReorder ? "Drag to reorder" : undefined}
                        className={cn(
                          "shrink-0 text-muted-foreground/45 transition-colors",
                          onReorder && "cursor-grab active:cursor-grabbing hover:text-foreground"
                        )}
                      >
                        <GripVertical aria-hidden="true" className="h-3.5 w-3.5" />
                      </span>
                      {onReorder && habits.length > 1 && (
                        <div className="flex flex-col shrink-0 -my-1">
                          <button
                            type="button"
                            disabled={rowIndex === 0}
                            onClick={() => shiftHabit(rowIndex, -1)}
                            aria-label={`Move ${habit.title} up`}
                            title="Move up"
                            className="flex h-4 w-4 items-center justify-center rounded text-muted-foreground/70 transition-colors hover:bg-accent hover:text-foreground disabled:opacity-25 disabled:pointer-events-none"
                          >
                            <ChevronUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={rowIndex === habits.length - 1}
                            onClick={() => shiftHabit(rowIndex, 1)}
                            aria-label={`Move ${habit.title} down`}
                            title="Move down"
                            className="flex h-4 w-4 items-center justify-center rounded text-muted-foreground/70 transition-colors hover:bg-accent hover:text-foreground disabled:opacity-25 disabled:pointer-events-none"
                          >
                            <ChevronDown className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                      <span
                        className={cn(
                          "h-2 w-2 shrink-0 rounded-full",
                          colorMeta.swatch
                        )}
                      />
                      <button
                        type="button"
                        onClick={() => onEdit(habit)}
                        className="min-w-0 flex-1 text-left transition-colors hover:text-primary"
                        title={`Edit ${habit.title}`}
                      >
                        <span className="block truncate text-sm font-medium leading-snug text-foreground">
                          {habit.title}
                        </span>
                        <span className="mt-0.5 flex items-center gap-1.5 text-xs leading-tight text-muted-foreground">
                          <span className={cn("font-medium", colorMeta.text)}>
                            {habit.category || "Health"}
                          </span>
                          {hoursLabel && (
                            <>
                              <span>·</span>
                              <span className="tabular-nums font-medium">{hoursLabel}</span>
                            </>
                          )}
                        </span>
                      </button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            aria-label={`Options for ${habit.title}`}
                            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground/70 opacity-100 transition-opacity hover:bg-accent hover:text-foreground sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                          >
                            <MoreHorizontal className="h-3.5 w-3.5" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start">
                          {onReorder && habits.length > 1 && (
                            <>
                              <DropdownMenuItem
                                disabled={rowIndex === 0}
                                onClick={() => shiftHabit(rowIndex, -1)}
                              >
                                <ArrowUp />
                                Move up
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                disabled={rowIndex === habits.length - 1}
                                onClick={() => shiftHabit(rowIndex, 1)}
                              >
                                <ArrowDown />
                                Move down
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                            </>
                          )}
                          <DropdownMenuItem onClick={() => onEdit(habit)}>
                            <Pencil />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => onArchiveToggle(habit)}>
                            {habit.archived ? <ArchiveRestore /> : <Archive />}
                            {habit.archived ? "Restore" : "Archive"}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onClick={() => onDelete(habit)}
                          >
                            <Trash2 />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </td>

                  {/* Day checkboxes */}
                  {monthDays.map((day, idx) => {
                    const done = completedSet.has(day.dateKey);
                    const loggedHours = hoursMap?.get(`${habit.id}:${day.dateKey}`);
                    const loggedLabel = formatHours(loggedHours);
                    const scheduled = isHabitScheduledOn(
                      habit.schedule_type,
                      habit.schedule_days,
                      day.dateKey
                    );
                    const isWeekEnd =
                      day.day % 7 === 0 || idx === monthDays.length - 1;
                    const isWeekStart = day.day > 1 && day.day % 7 === 1;
                    const style = WEEK_STYLES[day.weekNumber] ?? WEEK_STYLES[1];

                    return (
                      <td
                        key={day.dateKey}
                        className={cn(
                          "px-0 py-1.5 text-center align-middle",
                          style.colTint,
                          isWeekStart && "pl-1",
                          isWeekEnd &&
                            "pr-1 border-r-2 border-slate-300/80 dark:border-white/15"
                        )}
                      >
                        {scheduled || done ? (
                          <button
                            type="button"
                            onClick={() => onToggle(habit, day.dateKey)}
                            aria-pressed={done}
                            aria-label={`${habit.title} on ${day.dateKey}: ${
                              done
                                ? `completed${loggedLabel ? ` (${loggedLabel})` : ""}`
                                : "incomplete"
                            }`}
                            title={`${habit.title} · ${day.dateKey}${
                              done && loggedLabel ? ` · ${loggedLabel} logged` : ""
                            }`}
                            className={cn(
                              "mx-auto flex h-[20px] w-[20px] items-center justify-center rounded-[5px] border-[1.5px] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                              done
                                ? `${style.checkedBg} shadow-xs scale-[1.02]`
                                : `${style.border} bg-white/80 shadow-[inset_1px_1px_2px_rgba(110,126,115,0.16)] hover:bg-white dark:bg-transparent dark:shadow-none dark:hover:bg-accent/50`
                            )}
                          >
                            {done && <Check className="h-3 w-3 stroke-[3]" />}
                          </button>
                        ) : (
                          <span
                            aria-hidden="true"
                            title={`${habit.title} · ${day.dateKey} (not scheduled)`}
                            className={cn(
                              "mx-auto flex h-[20px] w-[20px] items-center justify-center rounded-[5px] border-[1.5px] bg-white/80 shadow-[inset_1px_1px_2px_rgba(110,126,115,0.16)] dark:bg-transparent dark:shadow-none",
                              style.border,
                              style.crossText
                            )}
                          >
                            <X className="h-3 w-3 stroke-[2.2]" />
                          </span>
                        )}
                      </td>
                    );
                  })}

                  {/* Progress % + bar */}
                  <td className="px-2.5 py-2 align-middle">
                    <div className="flex items-center gap-2">
                      <span className="w-8 shrink-0 text-right text-xs font-semibold tabular-nums text-foreground">
                        {pct}%
                      </span>
                      <div className="eos-progress-track h-1.5 flex-1">
                        <div
                          className="eos-progress-fill h-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </td>
                </tr>
              );
            })}

            {onAddHabit && (
              <tr className="border-t border-border/70">
                <td className="sticky left-0 z-10 border-r border-border bg-card/95 px-2 py-2 backdrop-blur-md">
                  <button
                    type="button"
                    onClick={onAddHabit}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-brand-soft hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Habit
                  </button>
                </td>
                <td colSpan={monthDays.length + 1} className="bg-muted/[0.06]" />
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
