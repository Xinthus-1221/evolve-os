"use client";

import * as React from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ArrowRight,
  Calendar,
  CalendarCheck2,
  CalendarDays,
  Check,
  Clock,
  Copy,
  GripVertical,
  LayoutGrid,
  Link2,
  List,
  MoreHorizontal,
  Pencil,
  Plus,
  Repeat,
  Search,
  Sparkles,
  Timer,
  Trash2,
} from "lucide-react";
import { db } from "@/lib/db";
import { addDays, formatShortDate, toDateKey } from "@/lib/date";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/ui/progress";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TaskFormDialog } from "@/features/planner/task-form-dialog";
import { TaskDetailSheet } from "@/features/planner/task-detail-sheet";
import { EndOfDayReviewDialog } from "@/features/planner/end-of-day-review-dialog";
import { useFocusStore } from "@/stores/focus-store";
import { PlannerCalendar } from "@/features/planner/planner-calendar";
import {
  TASK_CATEGORIES,
  createTask,
  deleteTask,
  duplicateTask,
  reorderTasks,
  rescheduleTask,
  toggleTaskCompleted,
  updateTask,
  type TaskInput,
} from "@/features/planner/task-service";
import { toast } from "@/stores/toast-store";
import type { Task, TaskCategory, TaskPriority } from "@/types";

type PlannerTab = "today" | "upcoming" | "overdue" | "completed" | "all";
type SortKey = "manual" | "due" | "priority" | "created";
type ViewMode = "list" | "grid" | "calendar";

const PRIORITY_BADGE: Record<TaskPriority, string> = {
  high: "border-rose-500/35 bg-rose-500/12 text-rose-600 dark:text-rose-300",
  medium: "border-amber-500/35 bg-amber-500/12 text-amber-600 dark:text-amber-300",
  low: "border-sky-500/35 bg-sky-500/12 text-sky-600 dark:text-sky-300",
};

const PRIORITY_RANK: Record<TaskPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

const EMPTY_COPY: Record<PlannerTab, { title: string; desc: string }> = {
  today: {
    title: "No tasks for today",
    desc: "Enjoy the clarity or use the quick-add bar above to set your top priority.",
  },
  upcoming: {
    title: "No upcoming tasks",
    desc: "Tasks scheduled for future dates will appear here.",
  },
  overdue: {
    title: "No overdue tasks",
    desc: "Great job staying on top of your schedule!",
  },
  completed: {
    title: "No completed tasks yet",
    desc: "Finished tasks will be collected here as you make progress.",
  },
  all: {
    title: "Your agenda is clear",
    desc: "Create your first task and optionally link it to a goal or milestone.",
  },
};

export function PlannerView() {
  const todayKey = React.useMemo(() => toDateKey(), []);
  const tomorrowKey = React.useMemo(() => addDays(todayKey, 1), [todayKey]);

  const [quickTitle, setQuickTitle] = React.useState("");
  const [quickPriority, setQuickPriority] = React.useState<TaskPriority>("medium");

  const [tab, setTab] = React.useState<PlannerTab>("today");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [priorityFilter, setPriorityFilter] = React.useState<"all" | TaskPriority>("all");
  const [categoryFilter, setCategoryFilter] = React.useState<"all" | TaskCategory>("all");
  const [sortBy, setSortBy] = React.useState<SortKey>("manual");
  const [viewMode, setViewMode] = React.useState<ViewMode>("list");

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingTask, setEditingTask] = React.useState<Task | null>(null);
  const [selectedTaskId, setSelectedTaskId] = React.useState<string | null>(null);
  const setFocusOpen = useFocusStore((s) => s.setDialogOpen);
  const [reviewOpen, setReviewOpen] = React.useState(false);
  const [deletingTask, setDeletingTask] = React.useState<Task | null>(null);

  const [draggingId, setDraggingId] = React.useState<string | null>(null);
  const [dragOverId, setDragOverId] = React.useState<string | null>(null);

  const allTasks = useLiveQuery(
    () => db.tasks.filter((t) => !t.deleted_at).toArray(),
    []
  );
  const goals = useLiveQuery(
    () => db.goals.filter((g) => !g.deleted_at).toArray(),
    []
  );

  const goalMap = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const g of goals ?? []) map.set(g.id, g.title);
    return map;
  }, [goals]);

  const selectedTask = React.useMemo(
    () => (allTasks ?? []).find((t) => t.id === selectedTaskId) ?? null,
    [allTasks, selectedTaskId]
  );

  // Dashboard stats
  const stats = React.useMemo(() => {
    const list = allTasks ?? [];
    const total = list.length;
    const completed = list.filter((t) => t.completed).length;
    const overdue = list.filter(
      (t) => !t.completed && t.due_date !== null && t.due_date < todayKey
    ).length;
    const pending = total - completed;
    const todayList = list.filter((t) => t.due_date === todayKey);
    const todayDone = todayList.filter((t) => t.completed).length;
    const todayPct =
      todayList.length > 0 ? Math.round((todayDone / todayList.length) * 100) : 0;
    const plannedMins = todayList.reduce(
      (s, t) => s + (t.estimated_minutes ?? 0),
      0
    );
    const loggedMins = todayList.reduce(
      (s, t) => s + (t.actual_minutes ?? 0),
      0
    );
    return {
      total,
      completed,
      pending,
      overdue,
      todayCount: todayList.length,
      todayDone,
      todayPct,
      plannedMins,
      loggedMins,
    };
  }, [allTasks, todayKey]);

  const filteredTasks = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = (allTasks ?? []).filter((t) => {
      if (tab === "today") {
        if (t.completed || t.due_date !== todayKey) return false;
      } else if (tab === "upcoming") {
        if (t.completed || (t.due_date !== null && t.due_date <= todayKey)) {
          return false;
        }
      } else if (tab === "overdue") {
        if (t.completed || !t.due_date || t.due_date >= todayKey) return false;
      } else if (tab === "completed") {
        if (!t.completed) return false;
      }

      if (priorityFilter !== "all" && t.priority !== priorityFilter) return false;
      if (categoryFilter !== "all" && (t.category ?? "Personal") !== categoryFilter) {
        return false;
      }
      if (q) {
        const hay = `${t.title} ${t.description ?? ""} ${t.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "due") {
        return (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999");
      }
      if (sortBy === "priority") {
        return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      }
      if (sortBy === "created") {
        return b.created_at.localeCompare(a.created_at);
      }
      const orderA = a.sort_order ?? Number.MAX_SAFE_INTEGER;
      const orderB = b.sort_order ?? Number.MAX_SAFE_INTEGER;
      if (orderA !== orderB) return orderA - orderB;
      return b.created_at.localeCompare(a.created_at);
    });
  }, [allTasks, tab, todayKey, priorityFilter, categoryFilter, searchQuery, sortBy]);

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    await createTask({
      title: quickTitle,
      notes: "",
      due_date: todayKey,
      priority: quickPriority,
      category: "Personal",
      goal_id: null,
    });
    setQuickTitle("");
    setTab("today");
    toast("Task added to today", { variant: "success" });
  };

  const handleSave = async (input: TaskInput) => {
    if (editingTask) {
      await updateTask(editingTask.id, input);
      toast("Task updated", { variant: "success" });
    } else {
      await createTask(input);
      toast("Task added", { description: input.title, variant: "success" });
    }
    setEditingTask(null);
  };

  const handleDropReorder = async (sourceId: string, targetId: string) => {
    if (sourceId === targetId) return;
    const ids = filteredTasks.map((t) => t.id);
    const from = ids.indexOf(sourceId);
    const to = ids.indexOf(targetId);
    if (from === -1 || to === -1) return;
    ids.splice(from, 1);
    ids.splice(to, 0, sourceId);
    await reorderTasks(ids);
  };

  const renderTaskMenu = (task: Task) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Options for ${task.title}`}
          onClick={(e) => e.stopPropagation()}
        >
          <MoreHorizontal className="h-4 w-4 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
        <DropdownMenuItem
          onClick={() => {
            setEditingTask(task);
            setFormOpen(true);
          }}
        >
          <Pencil />
          Edit
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={async () => {
            await duplicateTask(task);
            toast("Task duplicated", { variant: "success" });
          }}
        >
          <Copy />
          Duplicate
        </DropdownMenuItem>
        {!task.completed && (
          <DropdownMenuItem
            onClick={async () => {
              await rescheduleTask(task.id, tomorrowKey);
              toast("Moved to tomorrow");
            }}
          >
            <ArrowRight />
            Move to tomorrow
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="text-destructive focus:text-destructive"
          onClick={() => setDeletingTask(task)}
        >
          <Trash2 />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const renderTaskCard = (task: Task) => {
    const goalTitle = task.goal_id ? goalMap.get(task.goal_id) : null;
    const isOverdue =
      !task.completed && task.due_date !== null && task.due_date < todayKey;
    const subtasks = task.subtasks ?? [];
    const doneSubs = subtasks.filter((s) => s.completed).length;

    return (
      <div
        key={task.id}
        role="button"
        tabIndex={0}
        draggable={viewMode === "list" && sortBy === "manual"}
        onDragStart={(e) => {
          setDraggingId(task.id);
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/task-id", task.id);
        }}
        onDragOver={(e) => {
          if (!draggingId || draggingId === task.id) return;
          e.preventDefault();
          if (dragOverId !== task.id) setDragOverId(task.id);
        }}
        onDrop={(e) => {
          e.preventDefault();
          const source = draggingId || e.dataTransfer.getData("text/task-id");
          if (source) void handleDropReorder(source, task.id);
          setDraggingId(null);
          setDragOverId(null);
        }}
        onDragEnd={() => {
          setDraggingId(null);
          setDragOverId(null);
        }}
        onClick={() => setSelectedTaskId(task.id)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setSelectedTaskId(task.id);
          }
        }}
        className={cn(
          "eos-surface eos-surface-hover flex cursor-pointer items-start justify-between gap-3 rounded-2xl p-3.5 transition-all",
          draggingId === task.id && "opacity-45",
          dragOverId === task.id && "border-t-2 border-t-primary"
        )}
      >
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          {viewMode === "list" && sortBy === "manual" && (
            <GripVertical className="mt-1 h-3.5 w-3.5 shrink-0 text-muted-foreground/40 cursor-grab" />
          )}

          <button
            type="button"
            aria-pressed={task.completed}
            aria-label={task.completed ? "Mark incomplete" : "Mark complete"}
            onClick={(e) => {
              e.stopPropagation();
              void toggleTaskCompleted(task);
            }}
            className={cn(
              "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-[1.5px] transition-all",
              task.completed
                ? "eos-btn-primary border-transparent"
                : "border-emerald-600/55 bg-white/80 dark:border-primary/50 dark:bg-transparent"
            )}
          >
            {task.completed && <Check className="h-3.5 w-3.5 stroke-[2.8]" />}
          </button>

          <div className="min-w-0 space-y-1 flex-1">
            <p
              className={cn(
                "text-sm font-medium leading-snug text-foreground truncate",
                task.completed && "line-through opacity-55"
              )}
            >
              {task.title}
            </p>
            {task.description && (
              <p className="text-xs text-muted-foreground line-clamp-1">
                {task.description}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span
                className={cn(
                  "rounded-full border px-2 py-0.5 text-[10px] font-medium capitalize",
                  PRIORITY_BADGE[task.priority]
                )}
              >
                {task.priority}
              </span>
              <Badge variant="outline" className="text-[10px] py-0">
                {task.category ?? "Personal"}
              </Badge>
              {task.due_date && (
                <span
                  className={cn(
                    "inline-flex items-center gap-1 text-[11px]",
                    isOverdue
                      ? "font-medium text-destructive"
                      : "text-muted-foreground"
                  )}
                >
                  <Calendar className="h-3 w-3" />
                  {task.due_date === todayKey
                    ? "Today"
                    : formatShortDate(task.due_date)}
                </span>
              )}
              {(task.estimated_minutes || task.actual_minutes) && (
                <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Clock className="h-3 w-3" />
                  {task.actual_minutes ?? 0}/{task.estimated_minutes ?? 0}m
                </span>
              )}
              {subtasks.length > 0 && (
                <span className="text-[11px] text-muted-foreground">
                  {doneSubs}/{subtasks.length} subtasks
                </span>
              )}
              {task.recurrence && task.recurrence !== "none" && (
                <span className="inline-flex items-center gap-1 text-[10px] text-primary capitalize">
                  <Repeat className="h-2.5 w-2.5" />
                  {task.recurrence}
                </span>
              )}
              {goalTitle && (
                <Badge variant="outline" className="gap-1 py-0 text-[10px]">
                  <Link2 className="h-2.5 w-2.5 text-primary" />
                  {goalTitle}
                </Badge>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {renderTaskMenu(task)}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daily Planner"
        description="Plan your day, track focus time, and stay aligned with your goals."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="rounded-full"
              onClick={() => setFocusOpen(true)}
            >
              <Timer className="h-3.5 w-3.5 text-primary" />
              Focus Mode
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="rounded-full"
              onClick={() => setReviewOpen(true)}
            >
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              Daily Review
            </Button>
            <Button
              size="sm"
              className="rounded-full"
              onClick={() => {
                setEditingTask(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              New Task
            </Button>
          </div>
        }
      />

      {/* Daily Productivity Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Tasks</CardDescription>
            <CardTitle className="text-2xl font-semibold tabular-nums">
              {stats.total}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <ProgressBar value={stats.todayPct} label="Today's completion" />
            <p className="text-xs text-muted-foreground">
              Today: {stats.todayDone}/{stats.todayCount} ({stats.todayPct}%)
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Completed</CardDescription>
            <CardTitle className="text-2xl font-semibold tabular-nums">
              {stats.completed}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Time logged today: {stats.loggedMins}m
              {stats.plannedMins > 0 ? ` / ${stats.plannedMins}m est.` : ""}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Pending</CardDescription>
            <CardTitle className="text-2xl font-semibold tabular-nums">
              {stats.pending}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {stats.todayCount - stats.todayDone} remaining today
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Overdue</CardDescription>
            <CardTitle
              className={cn(
                "text-2xl font-semibold tabular-nums",
                stats.overdue > 0 && "text-destructive"
              )}
            >
              {stats.overdue}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {stats.overdue > 0 ? "Needs rescheduling" : "All caught up!"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Quick-add bar */}
      <Card>
        <CardContent className="p-4">
          <form
            onSubmit={handleQuickAdd}
            className="flex flex-col gap-2.5 sm:flex-row sm:items-center"
          >
            <Input
              placeholder="Quick-add a task for today..."
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              className="flex-1"
            />
            <div className="flex items-center gap-2">
              <select
                value={quickPriority}
                onChange={(e) => setQuickPriority(e.target.value as TaskPriority)}
                aria-label="Task priority"
                className="eos-inset h-9 rounded-lg px-2.5 text-xs text-foreground"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
              <Button type="submit" size="sm" className="shrink-0">
                <Plus className="h-4 w-4" />
                Add
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* 5 Tabs + View Toggle */}
      <div className="space-y-3">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "today", label: "Today" },
                { id: "upcoming", label: "Upcoming" },
                { id: "overdue", label: "Overdue" },
                { id: "completed", label: "Completed" },
                { id: "all", label: "All Tasks" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-xs font-medium transition-all",
                  tab === item.id
                    ? "eos-btn-primary"
                    : "eos-inset text-muted-foreground hover:text-foreground"
                )}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="eos-inset inline-flex w-fit items-center gap-1 rounded-lg p-0.5">
            {(
              [
                { id: "list", icon: List, label: "List view" },
                { id: "grid", icon: LayoutGrid, label: "Grid view" },
                { id: "calendar", icon: CalendarDays, label: "Calendar view" },
              ] as const
            ).map(({ id, icon: Icon, label }) => (
              <button
                key={id}
                type="button"
                aria-label={label}
                aria-pressed={viewMode === id}
                onClick={() => setViewMode(id)}
                className={cn(
                  "flex h-7 w-7 items-center justify-center rounded-md transition-all",
                  viewMode === id
                    ? "eos-btn-raised text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
              </button>
            ))}
          </div>
        </div>

        {/* Search, Priority, Category, Sort */}
        {viewMode !== "calendar" && (
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search tasks..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9 text-xs"
              />
            </div>
            <select
              value={priorityFilter}
              onChange={(e) =>
                setPriorityFilter(e.target.value as "all" | TaskPriority)
              }
              aria-label="Filter by priority"
              className="eos-inset h-9 rounded-lg px-3 text-xs text-foreground"
            >
              <option value="all">All priorities</option>
              <option value="high">High priority</option>
              <option value="medium">Medium priority</option>
              <option value="low">Low priority</option>
            </select>
            <select
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as "all" | TaskCategory)
              }
              aria-label="Filter by category"
              className="eos-inset h-9 rounded-lg px-3 text-xs text-foreground"
            >
              <option value="all">All categories</option>
              {TASK_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              aria-label="Sort tasks"
              className="eos-inset h-9 rounded-lg px-3 text-xs text-foreground"
            >
              <option value="manual">Sort: Manual order</option>
              <option value="due">Sort: Due date</option>
              <option value="priority">Sort: Priority</option>
              <option value="created">Sort: Recently created</option>
            </select>
          </div>
        )}
      </div>

      {/* Main Content */}
      {allTasks === undefined ? (
        <div className="eos-surface h-40 animate-pulse rounded-2xl" />
      ) : viewMode === "calendar" ? (
        <PlannerCalendar
          tasks={allTasks}
          onSelectTask={(t) => setSelectedTaskId(t.id)}
        />
      ) : filteredTasks.length === 0 ? (
        <EmptyState
          icon={<CalendarCheck2 className="h-5 w-5" />}
          title={EMPTY_COPY[tab].title}
          description={EMPTY_COPY[tab].desc}
          action={
            <Button
              size="sm"
              className="rounded-full"
              onClick={() => {
                setEditingTask(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              New Task
            </Button>
          }
        />
      ) : viewMode === "grid" ? (
        <div className="grid gap-3.5 md:grid-cols-2 lg:grid-cols-3">
          {filteredTasks.map(renderTaskCard)}
        </div>
      ) : (
        <div className="space-y-2.5">{filteredTasks.map(renderTaskCard)}</div>
      )}

      {/* Modals & Side Panels */}
      <TaskFormDialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditingTask(null);
        }}
        editing={editingTask}
        goals={goals ?? []}
        onSave={handleSave}
      />

      <TaskDetailSheet
        task={selectedTask}
        goals={goals ?? []}
        onClose={() => setSelectedTaskId(null)}
        onEdit={(t) => {
          setEditingTask(t);
          setFormOpen(true);
        }}
        onDelete={(t) => setDeletingTask(t)}
      />

      <EndOfDayReviewDialog
        open={reviewOpen}
        onOpenChange={setReviewOpen}
        tasks={allTasks ?? []}
      />

      <ConfirmDialog
        open={deletingTask !== null}
        onOpenChange={(open) => {
          if (!open) setDeletingTask(null);
        }}
        title="Delete task?"
        description={
          deletingTask
            ? `This will remove "${deletingTask.title}" from your planner.`
            : ""
        }
        confirmLabel="Delete task"
        onConfirm={async () => {
          if (!deletingTask) return;
          await deleteTask(deletingTask.id);
          if (selectedTaskId === deletingTask.id) setSelectedTaskId(null);
          toast("Task deleted");
          setDeletingTask(null);
        }}
      />
    </div>
  );
}
