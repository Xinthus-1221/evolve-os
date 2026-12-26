"use client";

import * as React from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Archive,
  ArchiveRestore,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Flag,
  LayoutGrid,
  Link2,
  List,
  MoreHorizontal,
  Pause,
  Pencil,
  Play,
  Plus,
  Search,
  Target,
  Trash2,
} from "lucide-react";
import { db } from "@/lib/db";
import { formatShortDate, formatTimestamp, toDateKey } from "@/lib/date";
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
import { GoalFormDialog } from "@/features/goals/goal-form-dialog";
import { GoalDetailSheet } from "@/features/goals/goal-detail-sheet";
import { GoalAnalyticsSection } from "@/features/goals/goal-analytics-section";
import {
  GOAL_CATEGORIES,
  GOAL_PRIORITIES,
  formatDaysRemaining,
  getDaysRemaining,
  getPriorityMeta,
  isGoalDueSoon,
} from "@/features/goals/goal-utils";
import {
  createGoal,
  deleteGoal,
  duplicateGoal,
  setGoalStatus,
  toggleGoalMilestone,
  updateGoal,
  type GoalInput,
} from "@/features/goals/goal-service";
import { toast } from "@/stores/toast-store";
import type { Goal, GoalPriority, GoalStatus } from "@/types";

type SortKey = "updated" | "deadline" | "priority" | "progress";

export function GoalsView() {
  const todayKey = React.useMemo(() => toDateKey(), []);

  const [statusFilter, setStatusFilter] = React.useState<"all" | GoalStatus>("all");
  const [categoryFilter, setCategoryFilter] = React.useState<string>("all");
  const [priorityFilter, setPriorityFilter] = React.useState<"all" | GoalPriority>("all");
  const [sortBy, setSortBy] = React.useState<SortKey>("updated");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [viewMode, setViewMode] = React.useState<"grid" | "list">("grid");

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingGoal, setEditingGoal] = React.useState<Goal | null>(null);
  const [selectedGoalId, setSelectedGoalId] = React.useState<string | null>(null);
  const [deletingGoal, setDeletingGoal] = React.useState<Goal | null>(null);

  const allGoals = useLiveQuery(async () => {
    const list = await db.goals.filter((g) => !g.deleted_at).toArray();
    return list.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  }, []);

  const allTasks = useLiveQuery(
    () => db.tasks.filter((t) => !t.deleted_at).toArray(),
    []
  );

  const selectedGoal = React.useMemo(
    () => (allGoals ?? []).find((g) => g.id === selectedGoalId) ?? null,
    [allGoals, selectedGoalId]
  );

  const linkedTaskCounts = React.useMemo(() => {
    const map = new Map<string, { total: number; done: number }>();
    for (const t of allTasks ?? []) {
      if (!t.goal_id) continue;
      const cur = map.get(t.goal_id) ?? { total: 0, done: 0 };
      cur.total++;
      if (t.completed) cur.done++;
      map.set(t.goal_id, cur);
    }
    return map;
  }, [allTasks]);

  const stats = React.useMemo(() => {
    const goals = allGoals ?? [];
    const nonArchived = goals.filter((g) => g.status !== "archived");
    const active = goals.filter((g) => g.status === "active").length;
    const completed = goals.filter((g) => g.status === "completed").length;
    const paused = goals.filter((g) => g.status === "paused").length;
    const dueSoon = goals.filter((g) => isGoalDueSoon(g, todayKey));
    const avgProgress =
      nonArchived.length > 0
        ? Math.round(
            nonArchived.reduce((s, g) => s + g.progress, 0) / nonArchived.length
          )
        : 0;
    return {
      total: goals.length,
      active,
      completed,
      paused,
      dueSoon,
      avgProgress,
    };
  }, [allGoals, todayKey]);

  const filtered = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = (allGoals ?? []).filter((g) => {
      if (statusFilter === "all") {
        if (g.status === "archived") return false;
      } else if (g.status !== statusFilter) {
        return false;
      }
      if (categoryFilter !== "all" && g.category !== categoryFilter) return false;
      if (
        priorityFilter !== "all" &&
        (g.priority ?? "medium") !== priorityFilter
      ) {
        return false;
      }
      if (q) {
        const hay = `${g.title} ${g.description} ${g.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "deadline") {
        return (a.target_date ?? "9999-12-31").localeCompare(
          b.target_date ?? "9999-12-31"
        );
      }
      if (sortBy === "priority") {
        return (
          getPriorityMeta(a.priority).rank - getPriorityMeta(b.priority).rank
        );
      }
      if (sortBy === "progress") return b.progress - a.progress;
      return b.updated_at.localeCompare(a.updated_at);
    });
  }, [
    allGoals,
    statusFilter,
    categoryFilter,
    priorityFilter,
    searchQuery,
    sortBy,
  ]);

  const handleSave = async (input: GoalInput) => {
    if (editingGoal) {
      await updateGoal(editingGoal.id, input);
      toast("Goal updated", { variant: "success" });
    } else {
      await createGoal(input);
      toast("Goal created", { description: input.title, variant: "success" });
    }
    setEditingGoal(null);
  };

  const renderActionMenu = (goal: Goal) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Actions for ${goal.title}`}
          onClick={(e) => e.stopPropagation()}
        >
          <MoreHorizontal className="h-4 w-4 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
        <DropdownMenuItem
          onClick={() => {
            setEditingGoal(goal);
            setFormOpen(true);
          }}
        >
          <Pencil />
          Edit
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={async () => {
            await duplicateGoal(goal);
            toast("Goal duplicated", { description: goal.title, variant: "success" });
          }}
        >
          <Copy />
          Duplicate
        </DropdownMenuItem>
        {goal.status !== "completed" && goal.status !== "archived" && (
          <DropdownMenuItem
            onClick={async () => {
              await setGoalStatus(goal.id, "completed");
              toast("Goal completed", { description: goal.title, variant: "success" });
            }}
          >
            <CheckCircle2 />
            Mark completed
          </DropdownMenuItem>
        )}
        {goal.status !== "archived" && (
          <DropdownMenuItem
            onClick={async () => {
              const next = goal.status === "paused" ? "active" : "paused";
              await setGoalStatus(goal.id, next);
              toast(next === "paused" ? "Goal paused" : "Goal resumed");
            }}
          >
            {goal.status === "paused" ? <Play /> : <Pause />}
            {goal.status === "paused" ? "Resume" : "Pause"}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          onClick={async () => {
            const next = goal.status === "archived" ? "active" : "archived";
            await setGoalStatus(goal.id, next);
            toast(next === "archived" ? "Goal archived" : "Goal restored");
          }}
        >
          {goal.status === "archived" ? <ArchiveRestore /> : <Archive />}
          {goal.status === "archived" ? "Restore" : "Archive"}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="text-destructive focus:text-destructive"
          onClick={() => setDeletingGoal(goal)}
        >
          <Trash2 />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Goals"
        description="Turn long-term ambitions into clear milestones and track progress."
        action={
          <Button
            size="sm"
            className="rounded-full"
            onClick={() => {
              setEditingGoal(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            New Goal
          </Button>
        }
      />

      {/* 5 Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Average Progress</CardDescription>
            <CardTitle className="text-2xl font-semibold tabular-nums">
              {stats.avgProgress}%
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ProgressBar value={stats.avgProgress} label="Average goal progress" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Active Goals</CardDescription>
            <CardTitle className="text-2xl font-semibold tabular-nums">
              {stats.active}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">Currently in progress</p>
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
              {stats.total > 0
                ? `${Math.round((stats.completed / stats.total) * 100)}% completion rate`
                : "No goals completed yet"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Paused</CardDescription>
            <CardTitle className="text-2xl font-semibold tabular-nums">
              {stats.paused}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">On hold for later</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Due Soon (7d)</CardDescription>
            <CardTitle className="text-2xl font-semibold tabular-nums">
              {stats.dueSoon.length}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {stats.dueSoon.length > 0
                ? "Needs attention soon"
                : "No urgent deadlines"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Upcoming deadline reminder banner */}
      {stats.dueSoon.length > 0 && (
        <div className="eos-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl border-primary/30 px-4 py-3 text-xs">
          <div className="flex items-center gap-2.5">
            <Bell className="h-4 w-4 text-primary shrink-0" />
            <span>
              <strong className="font-semibold text-foreground">
                {stats.dueSoon.length}{" "}
                {stats.dueSoon.length === 1 ? "goal" : "goals"}
              </strong>{" "}
              due within 7 days or overdue:{" "}
              <span className="text-muted-foreground">
                {stats.dueSoon
                  .slice(0, 2)
                  .map((g) => g.title)
                  .join(", ")}
              </span>
            </span>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-[11px]"
            onClick={() => {
              setStatusFilter("active");
              setSortBy("deadline");
            }}
          >
            View by deadline
          </Button>
        </div>
      )}

      {/* Search, Filters, Sorting & View Toggle */}
      <div className="space-y-3">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {(["all", "active", "completed", "paused", "archived"] as const).map(
              (status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 text-xs font-medium capitalize transition-all",
                    statusFilter === status
                      ? "eos-btn-primary"
                      : "eos-inset text-muted-foreground hover:text-foreground"
                  )}
                >
                  {status}
                </button>
              )
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="eos-inset inline-flex items-center gap-1 rounded-lg p-0.5">
              <button
                type="button"
                aria-label="Grid view"
                aria-pressed={viewMode === "grid"}
                onClick={() => setViewMode("grid")}
                className={cn(
                  "flex h-7 w-7 items-center justify-center rounded-md transition-all",
                  viewMode === "grid"
                    ? "eos-btn-raised text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="List view"
                aria-pressed={viewMode === "list"}
                onClick={() => setViewMode("list")}
                className={cn(
                  "flex h-7 w-7 items-center justify-center rounded-md transition-all",
                  viewMode === "list"
                    ? "eos-btn-raised text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <List className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search goals..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-9 text-xs"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="eos-inset h-9 rounded-lg px-3 text-xs text-foreground"
          >
            <option value="all">All categories</option>
            {GOAL_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) =>
              setPriorityFilter(e.target.value as "all" | GoalPriority)
            }
            aria-label="Filter by priority"
            className="eos-inset h-9 rounded-lg px-3 text-xs text-foreground"
          >
            <option value="all">All priorities</option>
            {GOAL_PRIORITIES.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label} priority
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            aria-label="Sort goals"
            className="eos-inset h-9 rounded-lg px-3 text-xs text-foreground"
          >
            <option value="updated">Sort: Recently updated</option>
            <option value="deadline">Sort: Deadline</option>
            <option value="priority">Sort: Priority</option>
            <option value="progress">Sort: Progress</option>
          </select>
        </div>
      </div>

      {/* Goal cards (Grid / List) */}
      {allGoals === undefined ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="eos-surface h-48 animate-pulse rounded-2xl" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Target className="h-5 w-5" />}
          title={
            statusFilter === "all" && !searchQuery
              ? "No goals yet"
              : "No matching goals"
          }
          description={
            statusFilter === "all" && !searchQuery
              ? "Set one meaningful goal, break it into milestones, and link daily tasks to make steady progress every week."
              : "Try adjusting your search or filter selections."
          }
          action={
            <Button
              size="sm"
              className="rounded-full"
              onClick={() => {
                setEditingGoal(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Create Goal
            </Button>
          }
        />
      ) : viewMode === "grid" ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((goal) => {
            const linked = linkedTaskCounts.get(goal.id);
            const priorityMeta = getPriorityMeta(goal.priority);
            const milestones = goal.milestones ?? [];
            const doneMilestones = milestones.filter((m) => m.completed).length;
            const days = getDaysRemaining(goal.target_date, todayKey);

            return (
              <Card
                key={goal.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedGoalId(goal.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedGoalId(goal.id);
                  }
                }}
                className="eos-surface-hover flex cursor-pointer flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="outline">{goal.category}</Badge>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium",
                          priorityMeta.badge
                        )}
                      >
                        <Flag className="h-2.5 w-2.5" />
                        {priorityMeta.label}
                      </span>
                      <Badge
                        variant={
                          goal.status === "completed"
                            ? "default"
                            : goal.status === "paused" ||
                                goal.status === "archived"
                              ? "secondary"
                              : "outline"
                        }
                        className="capitalize text-[10px]"
                      >
                        {goal.status}
                      </Badge>
                    </div>
                    {renderActionMenu(goal)}
                  </div>

                  <CardTitle className="pt-2 text-base leading-snug">
                    {goal.title}
                  </CardTitle>
                  {goal.description && (
                    <CardDescription className="line-clamp-2">
                      {goal.description}
                    </CardDescription>
                  )}
                </CardHeader>

                <CardContent className="flex flex-1 flex-col justify-between gap-3.5">
                  <div className="space-y-3">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">
                          {milestones.length > 0
                            ? `${doneMilestones}/${milestones.length} milestones`
                            : linked
                              ? `${linked.done}/${linked.total} tasks`
                              : "Progress"}
                        </span>
                        <span className="font-semibold tabular-nums text-foreground">
                          {goal.progress}%
                        </span>
                      </div>
                      <ProgressBar value={goal.progress} label={goal.title} />
                    </div>

                    {milestones.length > 0 && (
                      <ul className="space-y-1.5 pt-0.5">
                        {milestones.slice(0, 4).map((m) => (
                          <li key={m.id}>
                            <button
                              type="button"
                              aria-pressed={m.completed}
                              aria-label={
                                m.completed
                                  ? `Mark milestone ${m.title} incomplete`
                                  : `Mark milestone ${m.title} complete`
                              }
                              onClick={(e) => {
                                e.stopPropagation();
                                void toggleGoalMilestone(goal, m.id);
                              }}
                              className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-xs transition-colors hover:bg-accent/60"
                            >
                              <span
                                className={cn(
                                  "flex h-4 w-4 shrink-0 items-center justify-center rounded border-[1.5px] transition-all",
                                  m.completed
                                    ? "eos-btn-primary border-transparent"
                                    : "border-emerald-600/55 bg-white/80 dark:border-primary/50 dark:bg-transparent"
                                )}
                              >
                                {m.completed && (
                                  <Check className="h-2.5 w-2.5 stroke-[3]" />
                                )}
                              </span>
                              <span
                                className={cn(
                                  "flex-1 truncate text-foreground/90",
                                  m.completed && "line-through opacity-55"
                                )}
                              >
                                {m.title}
                              </span>
                              {m.due_date && (
                                <span className="shrink-0 text-[10px] text-muted-foreground tabular-nums">
                                  {formatShortDate(m.due_date)}
                                </span>
                              )}
                            </button>
                          </li>
                        ))}
                        {milestones.length > 4 && (
                          <li className="px-2 text-[11px] font-medium text-primary">
                            +{milestones.length - 4} more milestones
                          </li>
                        )}
                      </ul>
                    )}
                  </div>

                  <div className="space-y-1.5 border-t border-border/60 pt-3 text-[11px] text-muted-foreground">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3 text-primary" />
                        {goal.target_date
                          ? formatShortDate(goal.target_date)
                          : "No deadline"}
                      </span>
                      <span
                        className={cn(
                          "font-medium",
                          days !== null && days < 0 && goal.status === "active"
                            ? "text-destructive"
                            : "text-foreground/80"
                        )}
                      >
                        {formatDaysRemaining(days)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[10px]">
                      <span>Updated {formatTimestamp(goal.updated_at)}</span>
                      {linked && (
                        <span className="inline-flex items-center gap-1">
                          <Link2 className="h-2.5 w-2.5 text-primary" />
                          {linked.done}/{linked.total}
                        </span>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((goal) => {
            const priorityMeta = getPriorityMeta(goal.priority);
            const milestones = goal.milestones ?? [];
            const doneMilestones = milestones.filter((m) => m.completed).length;
            const days = getDaysRemaining(goal.target_date, todayKey);
            return (
              <div
                key={goal.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedGoalId(goal.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedGoalId(goal.id);
                  }
                }}
                className="eos-surface eos-surface-hover flex cursor-pointer flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-semibold text-foreground">
                      {goal.title}
                    </span>
                    <Badge variant="outline" className="text-[10px]">
                      {goal.category}
                    </Badge>
                    <span
                      className={cn(
                        "rounded-full border px-2 py-0.5 text-[10px] font-medium",
                        priorityMeta.badge
                      )}
                    >
                      {priorityMeta.label}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {milestones.length > 0
                      ? `${doneMilestones}/${milestones.length} milestones`
                      : "No milestones"}{" "}
                    · {formatDaysRemaining(days)} · Updated{" "}
                    {formatTimestamp(goal.updated_at)}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0 sm:w-56">
                  <div className="flex-1 space-y-1">
                    <div className="flex justify-end text-xs font-semibold tabular-nums text-foreground">
                      {goal.progress}%
                    </div>
                    <ProgressBar value={goal.progress} label={goal.title} />
                  </div>
                  {renderActionMenu(goal)}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Goal Analytics Section */}
      <GoalAnalyticsSection goals={allGoals ?? []} />

      {/* Create / Edit Modal */}
      <GoalFormDialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditingGoal(null);
        }}
        editing={editingGoal}
        availableTasks={allTasks ?? []}
        onSave={handleSave}
      />

      {/* Dedicated Goal Detail Slide-Over Panel */}
      <GoalDetailSheet
        goal={selectedGoal}
        allTasks={allTasks ?? []}
        onClose={() => setSelectedGoalId(null)}
        onEdit={(g) => {
          setEditingGoal(g);
          setFormOpen(true);
        }}
      />

      <ConfirmDialog
        open={deletingGoal !== null}
        onOpenChange={(open) => {
          if (!open) setDeletingGoal(null);
        }}
        title="Delete goal?"
        description={
          deletingGoal
            ? `This will remove "${deletingGoal.title}". Linked tasks will remain in your planner.`
            : ""
        }
        confirmLabel="Delete goal"
        onConfirm={async () => {
          if (!deletingGoal) return;
          await deleteGoal(deletingGoal.id);
          if (selectedGoalId === deletingGoal.id) setSelectedGoalId(null);
          toast("Goal deleted");
          setDeletingGoal(null);
        }}
      />
    </div>
  );
}
