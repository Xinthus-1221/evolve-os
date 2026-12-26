import type { Metadata } from "next";
import { HabitView } from "@/features/habits/habit-view";

export const metadata: Metadata = {
  title: "Habits",
};

export default function HabitsPage() {
  return <HabitView />;
}
