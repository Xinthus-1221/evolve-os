import { addDays, toDateKey } from "@/lib/date";
import type { JournalEntry, JournalMood } from "@/types";

export interface MoodMeta {
  value: JournalMood;
  label: string;
  dot: string;
  badge: string;
}

export const JOURNAL_MOODS: MoodMeta[] = [
  {
    value: "calm",
    label: "Calm",
    dot: "bg-emerald-400",
    badge: "text-emerald-700 bg-emerald-500/15 border-emerald-500/30 dark:text-[#6EE7B7] dark:bg-[#10B981]/18 dark:border-[#10B981]/35",
  },
  {
    value: "grateful",
    label: "Grateful",
    dot: "bg-amber-400",
    badge: "text-amber-700 bg-amber-400/15 border-amber-400/30 dark:text-amber-300 dark:bg-amber-400/14 dark:border-amber-400/30",
  },
  {
    value: "energized",
    label: "Energized",
    dot: "bg-teal-400",
    badge: "text-teal-700 bg-teal-400/15 border-teal-400/30 dark:text-teal-300 dark:bg-teal-400/14 dark:border-teal-400/30",
  },
  {
    value: "focused",
    label: "Focused",
    dot: "bg-sky-400",
    badge: "text-sky-700 bg-sky-400/15 border-sky-400/30 dark:text-sky-300 dark:bg-sky-400/14 dark:border-sky-400/30",
  },
  {
    value: "reflective",
    label: "Reflective",
    dot: "bg-violet-400",
    badge: "text-violet-700 bg-violet-400/15 border-violet-400/30 dark:text-violet-300 dark:bg-violet-400/14 dark:border-violet-400/30",
  },
  {
    value: "tired",
    label: "Tired",
    dot: "bg-slate-400",
    badge: "text-muted-foreground bg-muted border-border",
  },
  {
    value: "stressed",
    label: "Stressed",
    dot: "bg-rose-400",
    badge: "text-rose-700 bg-rose-400/15 border-rose-400/30 dark:text-rose-300 dark:bg-rose-400/14 dark:border-rose-400/30",
  },
];

export function getMoodMeta(mood: JournalMood): MoodMeta {
  return JOURNAL_MOODS.find((m) => m.value === mood) ?? JOURNAL_MOODS[0];
}

export const JOURNAL_TEMPLATES = {
  morning: {
    label: "Morning Reflection",
    title: "Morning Reflection",
    content: [
      "### What am I grateful for today?",
      "",
      "",
      "### What is my main priority today?",
      "",
      "",
      "### How do I want to approach today?",
      "",
    ].join("\n"),
  },
  evening: {
    label: "Evening Reflection",
    title: "Evening Reflection",
    content: [
      "### What went well today?",
      "",
      "",
      "### What did I learn?",
      "",
      "",
      "### What can I improve tomorrow?",
      "",
    ].join("\n"),
  },
} as const;

export const DAILY_PROMPTS = [
  "What small win from the last 24 hours deserves acknowledgment?",
  "If today could only move one needle forward, which one matters most?",
  "What is currently draining your energy, and what restores it?",
  "What would your most intentional self do next?",
  "Which habit has compounded the most positive change lately?",
  "What lesson keeps reappearing in your life right now?",
  "What can you simplify or let go of this week?",
  "Who or what made you feel grounded today?",
  "Where are you growing faster than you give yourself credit for?",
];

export function getDailyPromptIndex(date: Date = new Date()): number {
  const dayOfYear = Math.floor(
    (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) -
      Date.UTC(date.getFullYear(), 0, 0)) /
      86_400_000
  );
  return dayOfYear % DAILY_PROMPTS.length;
}

export function calculateJournalStreak(
  entries: JournalEntry[],
  todayKey: string = toDateKey()
): number {
  const dates = new Set(entries.filter((e) => !e.deleted_at).map((e) => e.date));
  if (dates.size === 0) return 0;

  let cursor = dates.has(todayKey) ? todayKey : addDays(todayKey, -1);
  let streak = 0;
  for (let i = 0; i < 366; i++) {
    if (dates.has(cursor)) {
      streak++;
      cursor = addDays(cursor, -1);
    } else {
      break;
    }
  }
  return streak;
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function estimateReadingTime(words: number): string {
  if (words === 0) return "0 min read";
  const mins = Math.max(1, Math.ceil(words / 200));
  return `${mins} min read`;
}
