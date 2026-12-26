import type { Weekday } from "@/types";

export const WEEKDAY_LABELS: { value: Weekday; short: string; label: string }[] = [
  { value: 0, short: "S", label: "Sun" },
  { value: 1, short: "M", label: "Mon" },
  { value: 2, short: "T", label: "Tue" },
  { value: 3, short: "W", label: "Wed" },
  { value: 4, short: "T", label: "Thu" },
  { value: 5, short: "F", label: "Fri" },
  { value: 6, short: "S", label: "Sat" },
];

/** Returns local YYYY-MM-DD date string without UTC shift issues. */
export function toDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Parses YYYY-MM-DD into a local Date at noon to avoid DST edge cases. */
export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

export function addDays(key: string, delta: number): string {
  const date = fromDateKey(key);
  date.setDate(date.getDate() + delta);
  return toDateKey(date);
}

export function getLastNDates(count: number, endKey: string = toDateKey()): string[] {
  const result: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    result.push(addDays(endKey, -i));
  }
  return result;
}

export function formatShortDate(key: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(fromDateKey(key));
}

export function formatShortWeekday(key: string): string {
  return new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(
    fromDateKey(key)
  );
}

export function formatTimestamp(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function isHabitScheduledOn(
  scheduleType: "daily" | "custom",
  scheduleDays: Weekday[],
  dateKey: string
): boolean {
  if (scheduleType === "daily") return true;
  const weekday = fromDateKey(dateKey).getDay() as Weekday;
  return scheduleDays.includes(weekday);
}

export interface MonthDayMeta {
  dateKey: string;
  day: number;
  weekdayShort: string;
  weekdayIndex: Weekday;
  isWeekend: boolean;
  weekNumber: number; // 1..5
}

export function getMonthDays(year: number, monthIndex: number): MonthDayMeta[] {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const result: MonthDayMeta[] = [];

  for (let day = 1; day <= daysInMonth; day++) {
    const date = new Date(year, monthIndex, day, 12, 0, 0);
    const weekdayIndex = date.getDay() as Weekday;
    const weekdayShort = new Intl.DateTimeFormat("en-US", {
      weekday: "narrow",
    }).format(date);
    result.push({
      dateKey: toDateKey(date),
      day,
      weekdayShort,
      weekdayIndex,
      isWeekend: weekdayIndex === 0 || weekdayIndex === 6,
      weekNumber: Math.ceil(day / 7),
    });
  }

  return result;
}

export function getMonthName(monthIndex: number): string {
  return new Intl.DateTimeFormat("en-US", { month: "long" }).format(
    new Date(2026, monthIndex, 1, 12, 0, 0)
  );
}
