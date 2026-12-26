export const APP_NAME = "Evolve OS";
export const APP_TAGLINE = "Become intentional. Build consistency. Evolve every day.";
export const APP_VERSION = "0.1.0";

export type DarkStyleId =
  | "aurora"
  | "midnight"
  | "obsidian"
  | "cyber"
  | "emerald"
  | "ocean"
  | "graphite";

export interface DarkStylePreset {
  id: DarkStyleId;
  name: string;
  description: string;
  background: string;
  card: string;
  accent: string;
}

export const DARK_STYLE_PRESETS: DarkStylePreset[] = [
  {
    id: "aurora",
    name: "Cyber Neumorphism",
    description: "Floating dark panels + cyan glow",
    background: "#090F1A",
    card: "#101929",
    accent: "#22D3EE",
  },
  {
    id: "midnight",
    name: "Midnight Glass",
    description: "Glass effects & subtle violet blur",
    background: "#0B0D12",
    card: "#151923",
    accent: "#8B5CF6",
  },
  {
    id: "obsidian",
    name: "Minimal Obsidian",
    description: "Clean monochrome, thin borders",
    background: "#090909",
    card: "#171717",
    accent: "#FFFFFF",
  },
  {
    id: "cyber",
    name: "Cyber Neon",
    description: "Neon cyan futuristic highlights",
    background: "#080D18",
    card: "#111C2E",
    accent: "#00D9FF",
  },
  {
    id: "emerald",
    name: "Emerald Luxe",
    description: "Elegant, luxurious & calm",
    background: "#0B100E",
    card: "#151F1A",
    accent: "#10B981",
  },
  {
    id: "ocean",
    name: "Deep Ocean",
    description: "Professional & easy on the eyes",
    background: "#080F1C",
    card: "#121D30",
    accent: "#3B82F6",
  },
  {
    id: "graphite",
    name: "Graphite + Orange",
    description: "Bold, modern & energetic",
    background: "#101010",
    card: "#1C1C1C",
    accent: "#FF7849",
  },
];

export type NavItem = {
  title: string;
  href: string;
  icon:
    | "overview"
    | "habits"
    | "journal"
    | "goals"
    | "planner"
    | "analytics"
    | "settings";
  description: string;
  mobilePrimary?: boolean;
};

export const NAV_ITEMS: NavItem[] = [
  {
    title: "Overview",
    href: "/",
    icon: "overview",
    description: "Your daily focus, progress, and momentum at a glance.",
    mobilePrimary: true,
  },
  {
    title: "Habits",
    href: "/habits",
    icon: "habits",
    description: "Build consistent routines and track daily streaks.",
    mobilePrimary: true,
  },
  {
    title: "Journal",
    href: "/journal",
    icon: "journal",
    description: "Distraction-free reflection, moods, and daily prompts.",
    mobilePrimary: true,
  },
  {
    title: "Goals",
    href: "/goals",
    icon: "goals",
    description: "Turn long-term ambitions into measurable milestones.",
  },
  {
    title: "Daily Planner",
    href: "/planner",
    icon: "planner",
    description: "Organize priorities, due dates, and goal-linked tasks.",
    mobilePrimary: true,
  },
  {
    title: "Analytics",
    href: "/analytics",
    icon: "analytics",
    description: "Understand your personal growth patterns over time.",
  },
  {
    title: "Settings",
    href: "/settings",
    icon: "settings",
    description: "Appearance, local storage, sync status, and preferences.",
  },
];
