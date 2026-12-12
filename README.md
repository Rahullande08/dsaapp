# RoadMentor

A calm, personalized, step-by-step coding and interview preparation platform built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Prisma + PostgreSQL**, and **Auth.js v5**.

## Key Features

- **5-Step Onboarding + Optional 8-Question Diagnostic:** Selects programming language, goal, level, daily/weekly schedule, and student/career situation.
- **Deterministic Plan Generation Engine (`src/lib/planner/engine.ts`):**
  - Builds schedules from versioned curated JSON templates in `/content`.
  - Automatically compresses to `core` topics + `Must-do` problems + shorter resources when time is tight, or expands with `extended` topics and mini projects when time allows.
  - Enforces daily time budgets (splits longer items into sequential parts).
  - Live switching between **Relaxed**, **Balanced**, and **Intensive** modes without losing progress.
  - One-click **Reschedule remaining plan** for missed days.
- **Single-Focus Daily Home (`/today`):** Shows one primary "Today's task", spaced revision reminders (3 / 14 / 60 days), streak, weekly progress, next milestone, and active challenge.
- **Curated Content Database (`/content`):**
  - Strictly 1 Primary + at most 1 Alternative resource per topic ("Recommended by RoadMentor").
  - Link-only problems sorted Easy -> Medium -> Hard (opens original platforms in a new tab).
  - Full 17-topic DSA tracks in C++, Python, and Java, plus Programming Fundamentals (9 languages), Web Dev, Competitive Programming, Backend Dev, Data Science/ML, App Dev, College Exams, and Placement Prep.
- **Progress, Challenges & Sunday Review (`/progress`, `/challenges`):**
  - 12-week consistency heatmap, difficulty breakdown, solved-alone topic strength, Medium solve-time trend, badges, streak freezes, completion certificates, accountability buddy emails, and opt-in challenge leaderboard.
- **GitHub Portfolio Sync (`/github`):**
  - Separate minimal-scope OAuth (`public_repo` by default), AES-256-GCM server-side encrypted tokens, clean `/<topic>/<number>-<slug>/solution.<ext>` commits, auto-updated `README.md`, and optional profile README snippet.
- **Optional AI Layer (`src/lib/ai.ts`):** Uses `LLM_API_KEY` (Gemini or OpenAI-compatible) only for motivational summary text and topic-scoped Q&A; the app works 100% without AI.
- **Privacy & Accessibility:** Light theme default (optional dark mode toggle in Settings), i18n-ready (`messages/en.json`), RTL preview toggle, guest mode, JSON data export, and account deletion.

## Local Development

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Install dependencies and generate the Prisma client:
   ```bash
   npm install --legacy-peer-deps
   npx prisma generate
   ```
3. Start PostgreSQL (either via Docker `docker compose up -d postgres`, or the built-in zero-Docker local Postgres server):
   ```bash
   npm run db:local-pg
   ```
   *(If using your own Postgres instance, run `npx prisma migrate deploy` or `npx prisma db push`.)*
4. Start the development server:
   ```bash
   npm run dev
   ```

## Scripts & Verification

- `npm run content:validate` — Validates all `/content` roadmaps, resources, and problems with Zod and cross-reference checks.
- `npm run content:check-links` — Checks HTTP status of all curated resource and problem URLs.
- `npm test` — Runs Vitest unit tests for the plan engine, GitHub helpers, and streak metrics.
- `npm run test:e2e` — Runs Playwright desktop & mobile end-to-end tests.
- `npm run build` — Builds the optimized production Next.js bundle.
- `npm run lint` — Runs ESLint.

See [`docs/ADDING_CONTENT.md`](docs/ADDING_CONTENT.md) for instructions on adding new languages, goals, and locales.
