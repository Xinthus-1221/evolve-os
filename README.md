# Evolve OS

> Become intentional. Build consistency. Evolve every day.

A premium, local-first **Personal Growth Operating System** built with Next.js (App Router), TypeScript, Tailwind CSS, Dexie.js (IndexedDB), Recharts, Supabase, and PWA support.

- **Live Web App:** `https://YOUR_APP.vercel.app` *(add your deployed Vercel link here)*
- **Android APK:** Download from [GitHub Releases](../../releases) *(package your live URL with [PWABuilder](https://www.pwabuilder.com))*

## Features

- **Overview Dashboard (`/`)** — Time-of-day greeting, daily progress bar, editable Daily Focus, interactive Today's Habits, live Active Goals & Today's Tasks, recent journal entries, and 7-day activity summary.
- **Habit Tracker (`/habits`)** — Monthly Week 1–5 matrix table with distinct week colors, daily progress line chart, monthly donut ring, fixed-color categories (default + custom), optional hours tracking & time-spent logging dialog, drag-and-drop & Up/Down reordering, duplicate prevention, and archive/delete.
- **Journal (`/journal`)** — Calm, distraction-free Gratitude Journal layout with 5 emoji moods, feeling tags, custom tags, image & file attachments, voice dictation, streak counter, Morning/Evening reflection templates, and searchable history.
- **Goals (`/goals`)** — Complete goal system with categories, priorities, start/target dates, success criteria, inline milestone checklists with auto-calculated non-double-counting progress, linked planner tasks, slide-over detail panel, check-ins, reminders, Recharts analytics, filters/sort, and grid/list views.
- **Daily Planner (`/planner`)** — Full task manager with Today / Upcoming / Overdue / Completed / All tabs, quick-add, subtasks, recurring tasks, goal & milestone linking, drag-and-drop ordering, Daily / Weekly / Monthly calendar with drag-and-drop rescheduling, standalone global **Focus Mode** timer with floating countdown pill, and End-of-Day Review.
- **Analytics (`/analytics`)** — Live Recharts `AreaChart` & `BarChart` visualizations (7D/30D) and a 90-day combined activity heatmap computed strictly from real data.
- **Settings (`/settings`)** — Light (Neumorphism + Glassmorphism) / Dark (7 switchable dark-mode UI presets) / System themes, Supabase cloud sync & migration status, and **JSON Data Export & Restore**.
- **Local-First & Offline PWA** — Works 100% offline via IndexedDB (`Dexie.js`) + service worker (`public/sw.js`) + web app manifest (`public/manifest.json`) + install prompt.

## Getting Started (Local Development)

```bash
git clone https://github.com/YOUR_USERNAME/evolve-os.git
cd evolve-os
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The app works immediately in **local-only mode** with no environment variables required.

## Optional: Supabase Cloud Sync Setup

1. Create a free project at [supabase.com](https://supabase.com).
2. In **SQL Editor**, run [`supabase/migrations/0001_init_evolve_os.sql`](supabase/migrations/0001_init_evolve_os.sql) (creates all 6 tables with strict Row Level Security so every user's data is isolated).
3. Copy `.env.example` to `.env.local` and fill in your **Project URL** and **Publishable key** (never use a Secret / `service_role` key):

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_KEY
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

4. Restart the dev server, visit `/auth` (or **Settings**), create an account, and click **Migrate local data**.

## Deploy to Vercel

1. Push this repository to GitHub (`.env.local` is already ignored by `.gitignore`).
2. Import the repo at [vercel.com](https://vercel.com).
3. Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `NEXT_PUBLIC_APP_URL` in **Project Settings → Environment Variables**.
4. Deploy.
5. In Supabase → **Authentication → URL Configuration**, set **Site URL** to your Vercel URL and add `https://YOUR_APP.vercel.app/**` to **Redirect URLs**.

## Build an Android APK (Free, ~2 Minutes)

1. Copy your deployed `https://YOUR_APP.vercel.app` URL.
2. Go to [pwabuilder.com](https://www.pwabuilder.com) and enter your URL.
3. Click **Package for Stores → Android → Generate Package** and download the `.apk`.
4. Upload the `.apk` to **GitHub → Releases** so anyone can download and install it directly.

## Scripts

- `npm run dev` — Start development server (Turbopack)
- `npm run build` — Build for production
- `npm run start` — Start production server
- `npm run lint` — Run ESLint
- `npm run typecheck` — Run TypeScript type checking

## License

MIT — see [LICENSE](LICENSE).
