-- Evolve OS — Initial Cloud Schema & Row Level Security Migration
-- Run this in the Supabase SQL Editor or via Supabase CLI (`supabase db push`).

create extension if not exists "pgcrypto";

-- Helper trigger to keep updated_at accurate
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================================
-- 1. PROFILES
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  daily_focus text not null default '',
  daily_focus_date date,
  theme_preference text not null default 'system'
    check (theme_preference in ('light', 'dark', 'system')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.handle_updated_at();

alter table public.profiles enable row level security;

create policy "Users can view own profile"
  on public.profiles for select using (auth.uid() = id);
create policy "Users can insert own profile"
  on public.profiles for insert with check (auth.uid() = id);
create policy "Users can update own profile"
  on public.profiles for update using (auth.uid() = id);

-- Automatically provision a profile row on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- 2. HABITS
-- ============================================================================
create table if not exists public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0 and char_length(title) <= 120),
  description text not null default '',
  color text not null default 'emerald'
    check (color in ('emerald', 'cyan', 'violet', 'amber', 'rose', 'blue')),
  category text not null default 'Health',
  target_hours numeric(5,2) check (target_hours is null or (target_hours >= 0 and target_hours <= 24)),
  schedule_type text not null default 'daily'
    check (schedule_type in ('daily', 'custom')),
  schedule_days smallint[] not null default array[0,1,2,3,4,5,6]::smallint[],
  sort_order integer not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists habits_user_updated_idx on public.habits (user_id, updated_at desc);
create index if not exists habits_user_archived_idx on public.habits (user_id, archived) where deleted_at is null;

create trigger habits_updated_at
  before update on public.habits
  for each row execute function public.handle_updated_at();

alter table public.habits enable row level security;

create policy "Users can view own habits"
  on public.habits for select using (auth.uid() = user_id);
create policy "Users can insert own habits"
  on public.habits for insert with check (auth.uid() = user_id);
create policy "Users can update own habits"
  on public.habits for update using (auth.uid() = user_id);
create policy "Users can delete own habits"
  on public.habits for delete using (auth.uid() = user_id);

-- ============================================================================
-- 3. HABIT LOGS (prevents duplicate completion per habit + date)
-- ============================================================================
create table if not exists public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  habit_id uuid not null references public.habits(id) on delete cascade,
  date date not null,
  completed boolean not null default true,
  hours_spent numeric(5,2) check (hours_spent is null or (hours_spent >= 0 and hours_spent <= 24)),
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint habit_logs_unique_habit_date unique (habit_id, date)
);

create index if not exists habit_logs_user_date_idx on public.habit_logs (user_id, date desc);
create index if not exists habit_logs_habit_idx on public.habit_logs (habit_id);

create trigger habit_logs_updated_at
  before update on public.habit_logs
  for each row execute function public.handle_updated_at();

alter table public.habit_logs enable row level security;

create policy "Users can view own habit logs"
  on public.habit_logs for select using (auth.uid() = user_id);
create policy "Users can insert own habit logs"
  on public.habit_logs for insert with check (auth.uid() = user_id);
create policy "Users can update own habit logs"
  on public.habit_logs for update using (auth.uid() = user_id);
create policy "Users can delete own habit logs"
  on public.habit_logs for delete using (auth.uid() = user_id);

-- ============================================================================
-- 4. JOURNAL ENTRIES (strictly private per user)
-- ============================================================================
create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Untitled Entry',
  content text not null default '',
  mood text not null default 'calm'
    check (mood in ('calm', 'grateful', 'energized', 'focused', 'reflective', 'tired', 'stressed')),
  date date not null default current_date,
  template text not null default 'blank'
    check (template in ('blank', 'morning', 'evening')),
  tags text[] not null default array[]::text[],
  favorite boolean not null default false,
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists journal_user_date_idx on public.journal_entries (user_id, date desc);
create index if not exists journal_user_mood_idx on public.journal_entries (user_id, mood) where deleted_at is null;

create trigger journal_entries_updated_at
  before update on public.journal_entries
  for each row execute function public.handle_updated_at();

alter table public.journal_entries enable row level security;

create policy "Users can view own journal entries"
  on public.journal_entries for select using (auth.uid() = user_id);
create policy "Users can insert own journal entries"
  on public.journal_entries for insert with check (auth.uid() = user_id);
create policy "Users can update own journal entries"
  on public.journal_entries for update using (auth.uid() = user_id);
create policy "Users can delete own journal entries"
  on public.journal_entries for delete using (auth.uid() = user_id);

-- ============================================================================
-- 5. GOALS
-- ============================================================================
create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0 and char_length(title) <= 160),
  description text not null default '',
  category text not null default 'Personal',
  priority text not null default 'medium'
    check (priority in ('high', 'medium', 'low')),
  start_date date,
  target_date date,
  success_criteria text not null default '',
  reminder_frequency text not null default 'none'
    check (reminder_frequency in ('none', 'daily', 'weekly')),
  status text not null default 'active'
    check (status in ('active', 'completed', 'paused', 'archived')),
  progress integer not null default 0 check (progress >= 0 and progress <= 100),
  milestones jsonb not null default '[]'::jsonb,
  check_ins jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists goals_user_status_idx on public.goals (user_id, status) where deleted_at is null;

create trigger goals_updated_at
  before update on public.goals
  for each row execute function public.handle_updated_at();

alter table public.goals enable row level security;

create policy "Users can view own goals"
  on public.goals for select using (auth.uid() = user_id);
create policy "Users can insert own goals"
  on public.goals for insert with check (auth.uid() = user_id);
create policy "Users can update own goals"
  on public.goals for update using (auth.uid() = user_id);
create policy "Users can delete own goals"
  on public.goals for delete using (auth.uid() = user_id);

-- ============================================================================
-- 6. TASKS
-- ============================================================================
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0 and char_length(title) <= 200),
  description text not null default '',
  notes text not null default '',
  due_date date,
  start_time text,
  end_time text,
  estimated_minutes integer check (estimated_minutes is null or (estimated_minutes >= 0 and estimated_minutes <= 1440)),
  actual_minutes integer not null default 0 check (actual_minutes >= 0),
  priority text not null default 'medium'
    check (priority in ('low', 'medium', 'high')),
  category text not null default 'Personal'
    check (category in ('Work', 'Study', 'Personal', 'Health', 'Other')),
  status text not null default 'pending'
    check (status in ('pending', 'in_progress', 'completed')),
  subtasks jsonb not null default '[]'::jsonb,
  recurrence text not null default 'none'
    check (recurrence in ('none', 'daily', 'weekly', 'monthly', 'custom')),
  reminder_time text,
  sort_order integer not null default 0,
  focus_sessions jsonb not null default '[]'::jsonb,
  completed boolean not null default false,
  completed_at timestamptz,
  goal_id uuid references public.goals(id) on delete set null,
  milestone_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists tasks_user_due_idx on public.tasks (user_id, due_date) where deleted_at is null;
create index if not exists tasks_user_goal_idx on public.tasks (user_id, goal_id);

create trigger tasks_updated_at
  before update on public.tasks
  for each row execute function public.handle_updated_at();

alter table public.tasks enable row level security;

create policy "Users can view own tasks"
  on public.tasks for select using (auth.uid() = user_id);
create policy "Users can insert own tasks"
  on public.tasks for insert with check (auth.uid() = user_id);
create policy "Users can update own tasks"
  on public.tasks for update using (auth.uid() = user_id);
create policy "Users can delete own tasks"
  on public.tasks for delete using (auth.uid() = user_id);
