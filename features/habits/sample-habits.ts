import { createId, db, enqueueSync, ensureDefaultCategories, nowIso } from "@/lib/db";
import type { Habit, HabitColor, Weekday } from "@/types";

export const SAMPLE_HABITS_SEED_KEY = "evolve-os-sample-habits-seeded";

interface SampleHabitSpec {
  title: string;
  description: string;
  category: string;
  color: HabitColor;
  target_hours: number | null;
  schedule_type: "daily" | "custom";
  schedule_days: Weekday[];
}

export const SAMPLE_HABITS: SampleHabitSpec[] = [
  {
    title: "Morning Walk",
    description: "Outdoor sunlight walk right after waking up",
    category: "Health",
    color: "emerald",
    target_hours: 0.5,
    schedule_type: "daily",
    schedule_days: [0, 1, 2, 3, 4, 5, 6],
  },
  {
    title: "Strength Training",
    description: "Resistance workout or bodyweight circuit",
    category: "Health",
    color: "emerald",
    target_hours: 1,
    schedule_type: "custom",
    schedule_days: [1, 3, 5],
  },
  {
    title: "Hydration (2.5L)",
    description: "Keep water bottle filled throughout the day",
    category: "Health",
    color: "emerald",
    target_hours: null,
    schedule_type: "daily",
    schedule_days: [0, 1, 2, 3, 4, 5, 6],
  },
  {
    title: "Morning Meditation",
    description: "10–15 minutes of calm breathwork",
    category: "Mindfulness",
    color: "violet",
    target_hours: 0.25,
    schedule_type: "daily",
    schedule_days: [0, 1, 2, 3, 4, 5, 6],
  },
  {
    title: "Evening Reflection",
    description: "Write 3 wins and 1 lesson before bed",
    category: "Mindfulness",
    color: "violet",
    target_hours: 0.25,
    schedule_type: "daily",
    schedule_days: [0, 1, 2, 3, 4, 5, 6],
  },
  {
    title: "Read 20 Pages",
    description: "Non-fiction or personal growth book",
    category: "Learning",
    color: "blue",
    target_hours: 0.5,
    schedule_type: "daily",
    schedule_days: [0, 1, 2, 3, 4, 5, 6],
  },
  {
    title: "Skill Practice",
    description: "Focused coding, design, or language study",
    category: "Learning",
    color: "blue",
    target_hours: 1.5,
    schedule_type: "custom",
    schedule_days: [1, 2, 3, 4, 5],
  },
  {
    title: "Deep Work Block",
    description: "No notifications, single highest-priority task",
    category: "Work",
    color: "amber",
    target_hours: 2,
    schedule_type: "custom",
    schedule_days: [1, 2, 3, 4, 5],
  },
  {
    title: "Plan Tomorrow",
    description: "Pick top 3 priorities before closing the day",
    category: "Work",
    color: "amber",
    target_hours: 0.25,
    schedule_type: "custom",
    schedule_days: [0, 1, 2, 3, 4],
  },
  {
    title: "Screen-Free Hour",
    description: "No phone or laptop during the last hour before sleep",
    category: "Lifestyle",
    color: "cyan",
    target_hours: 1,
    schedule_type: "daily",
    schedule_days: [0, 1, 2, 3, 4, 5, 6],
  },
  {
    title: "Tidy Workspace",
    description: "Quick 15-minute desk and room reset",
    category: "Lifestyle",
    color: "cyan",
    target_hours: 0.25,
    schedule_type: "daily",
    schedule_days: [0, 1, 2, 3, 4, 5, 6],
  },
  {
    title: "Connect with Family",
    description: "Call or spend quality time with someone you care about",
    category: "Personal",
    color: "rose",
    target_hours: 0.5,
    schedule_type: "custom",
    schedule_days: [0, 3, 6],
  },
];

export async function addSampleHabits(): Promise<number> {
  await ensureDefaultCategories();
  const existing = await db.habits.filter((h) => !h.deleted_at).toArray();
  const existingTitles = new Set(existing.map((h) => h.title.trim().toLowerCase()));
  let nextOrder =
    existing.reduce((max, h, idx) => Math.max(max, h.sort_order ?? idx), -1) + 1;

  const ts = nowIso();
  let added = 0;

  await db.transaction("rw", db.habits, db.sync_queue, async () => {
    for (const spec of SAMPLE_HABITS) {
      if (existingTitles.has(spec.title.toLowerCase())) continue;
      const habit: Habit = {
        id: createId(),
        user_id: null,
        title: spec.title,
        description: spec.description,
        color: spec.color,
        category: spec.category,
        target_hours: spec.target_hours,
        schedule_type: spec.schedule_type,
        schedule_days: spec.schedule_days,
        sort_order: nextOrder++,
        archived: false,
        created_at: ts,
        updated_at: ts,
        deleted_at: null,
        sync_status: "pending",
      };
      await db.habits.add(habit);
      await enqueueSync("habits", habit.id, "upsert");
      added++;
    }
  });

  if (typeof window !== "undefined") {
    window.localStorage.setItem(SAMPLE_HABITS_SEED_KEY, "1");
  }
  return added;
}
