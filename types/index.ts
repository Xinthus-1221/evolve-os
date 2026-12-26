export type EntityId = string;
export type SyncStatus = "pending" | "synced";

export interface SyncMeta {
  id: EntityId;
  user_id: EntityId | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  sync_status: SyncStatus;
}

export interface Profile extends SyncMeta {
  display_name: string;
  daily_focus: string;
  daily_focus_date: string | null;
  theme_preference: "light" | "dark" | "system";
}

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Sun ... 6 = Sat

export type HabitColor =
  | "emerald"
  | "cyan"
  | "violet"
  | "amber"
  | "rose"
  | "blue";

export interface HabitCategory {
  id: EntityId;
  name: string;
  color: HabitColor;
  is_default: boolean;
  created_at: string;
}

export interface Habit extends SyncMeta {
  title: string;
  description: string;
  color: HabitColor;
  category: string;
  target_hours: number | null;
  schedule_type: "daily" | "custom";
  schedule_days: Weekday[];
  sort_order?: number;
  archived: boolean;
}

export interface HabitLog extends SyncMeta {
  habit_id: EntityId;
  date: string; // YYYY-MM-DD (local)
  completed: boolean;
  hours_spent?: number | null;
  note: string;
}

export type JournalMood =
  | "calm"
  | "grateful"
  | "energized"
  | "focused"
  | "reflective"
  | "tired"
  | "stressed";

export interface JournalAttachment {
  id: EntityId;
  name: string;
  type: string;
  dataUrl: string;
}

export interface JournalEntry extends SyncMeta {
  title: string;
  content: string;
  mood: JournalMood;
  date: string; // YYYY-MM-DD (local)
  template: "blank" | "morning" | "evening";
  tags?: string[];
  favorite?: boolean;
  pinned?: boolean;
  attachments?: JournalAttachment[];
}

export type GoalStatus = "active" | "completed" | "paused" | "archived";
export type GoalPriority = "high" | "medium" | "low";
export type GoalReminder = "none" | "daily" | "weekly";

export interface GoalMilestone {
  id: EntityId;
  title: string;
  completed: boolean;
  due_date?: string | null;
}

export interface GoalCheckIn {
  id: EntityId;
  date: string; // YYYY-MM-DD
  note: string;
  progress_snapshot: number;
  created_at: string;
}

export interface Goal extends SyncMeta {
  title: string;
  description: string;
  category: string;
  priority?: GoalPriority;
  start_date?: string | null;
  target_date: string | null;
  success_criteria?: string;
  reminder_frequency?: GoalReminder;
  status: GoalStatus;
  progress: number;
  milestones: GoalMilestone[];
  check_ins?: GoalCheckIn[];
}

export type TaskPriority = "low" | "medium" | "high";
export type TaskCategory = "Work" | "Study" | "Personal" | "Health" | "Other";
export type TaskStatus = "pending" | "in_progress" | "completed";
export type TaskRecurrence = "none" | "daily" | "weekly" | "monthly" | "custom";

export interface TaskSubtask {
  id: EntityId;
  title: string;
  completed: boolean;
}

export interface FocusSession {
  id: EntityId;
  started_at: string;
  duration_minutes: number;
  mode: "focus" | "pomodoro";
}

export interface Task extends SyncMeta {
  title: string;
  description?: string;
  notes: string;
  due_date: string | null;
  start_time?: string | null; // HH:mm
  end_time?: string | null; // HH:mm
  estimated_minutes?: number | null;
  actual_minutes?: number | null;
  priority: TaskPriority;
  category?: TaskCategory;
  status?: TaskStatus;
  subtasks?: TaskSubtask[];
  recurrence?: TaskRecurrence;
  reminder_time?: string | null;
  sort_order?: number;
  focus_sessions?: FocusSession[];
  completed: boolean;
  completed_at: string | null;
  goal_id: EntityId | null;
  milestone_id?: EntityId | null;
}

export interface SyncQueueItem {
  id: EntityId;
  table: "profiles" | "habits" | "habit_logs" | "journal_entries" | "goals" | "tasks";
  record_id: EntityId;
  operation: "upsert" | "delete";
  queued_at: string;
}
