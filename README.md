# FELIX — Your Personal Digital Universe

A native Windows desktop application: a themed, interactive desktop
environment with a floating-window manager, a customizable dock, an
animated anime companion, a personalized cloud-AI companion with memory
and voice, and a growing set of personal-life modules (Planner, Books,
Music, Stray Kids, Arcade, Study Studio, Creative Studio, Instruments).

This is **Phase 1 + Phase 2 (desktop refinement) + Phase 3 (FELIX AI —
the intelligence engine) + Phase 4 (LIFEOS — the complete personal life
management ecosystem) + Phase 5 (BOOKS — the personal digital library
ecosystem)** of a multi-phase build — see `DEVELOPMENT_STATUS.md` for
exactly what's implemented vs. architected-but-pending, `ARCHITECTURE.md`
for how it fits together, `docs/FELIX_AI.md` /
`docs/PRIVACY_AND_SECURITY.md` for the AI companion specifically,
`docs/LIFEOS.md` / `docs/CALENDAR_ARCHITECTURE.md` /
`docs/REMINDER_ENGINE.md` for LIFEOS, and `docs/BOOKS.md` /
`docs/BOOKS_ARCHITECTURE.md` for BOOKS.

## What's real right now

- A real Tauri 2 + Rust + React + TypeScript desktop app — not a website,
  not an Electron app, not a mockup.
- A fully art-directed **Christmas Wonderland** theme applied consistently
  across the wallpaper, dock, floating windows, and widgets.
- A working **floating-window manager**: drag, resize, minimize,
  maximize, focus, close — all persisted to a local SQLite database,
  restored after a restart, and (Phase 2) remembering each app's last
  position/size so reopening it doesn't re-cascade a fresh spot.
- A **customizable dock** (position: bottom/left/right, size) with hover
  animations, per-app companion reactions, and a modular app launcher
  with search, a "Recent" row, and Available/Coming-soon grouping.
- A **desktop right-click context menu**: change theme, add a widget,
  show/hide Felix, open the launcher or Settings, refresh the desktop.
- A small **SQLite-backed widget gallery** (Clock, Date, a local/offline
  Daily Quote), addable from the context menu, draggable, removable.
- A **transparent, always-on-top anime Felix companion** in its own OS
  window, which physically moves toward a dock icon you hover (with a
  different reaction per app), has a 15-state animation framework, idle
  behavior, a click-to-interact panel, and a real show/hide toggle.
- A **live theme-switching system** (9 themes registered; 2 fully
  designed, 7 honest functional placeholders for later phases).
- **System tray** and **Windows startup** integration.
- **FELIX AI (Phase 3)**: a real, backend-mediated chat companion over
  your own OpenAI- or Anthropic-compatible API key — streaming replies,
  persistent long-term memory kept separate from conversation history
  (with explicit consent required for sensitive categories), an
  8-trait personality system, a small permissioned set of desktop
  actions it can take (with confirmation prompts by default), and voice
  input/output via the browser's built-in speech APIs. Your API key
  lives in your OS's secure credential store, never in this app's
  database. If a request to your provider fails, you see the real error
  — FELIX never fabricates a reply. See `docs/FELIX_AI.md` and
  `docs/PRIVACY_AND_SECURITY.md`.
- **LIFEOS (Phase 4)**: a complete personal life management ecosystem —
  a Yearly Planner, full Month/Week/Day calendar with recurring events,
  advanced task management (subtasks, priorities, categories, drag-
  reorder), an encouraging (never guilt-inducing) habit tracker, water
  and exercise tracking, a skincare routine journal, a Study Planner
  with a real Pomodoro timer, a restart-safe and duplicate-free
  reminder/notification engine, a Notification Center, Analytics that
  never fabricates missing data, and a private, local-by-default
  Journal. Eight new desktop widgets and eight new FELIX AI tools (all
  database-backed, never fabricated) extend Phase 2's widget system and
  Phase 3's tool-calling respectively. See `docs/LIFEOS.md`,
  `docs/CALENDAR_ARCHITECTURE.md`, and `docs/REMINDER_ENGINE.md`.
- **BOOKS (Phase 5)**: a personal digital library — a real in-app PDF
  reader (pdf.js) with genuine text-layer search and highlighting (an
  honest limitation banner, never a silent failure, on PDFs with no
  extractable text layer), PDF import with duplicate detection and an
  honest want-to-read-vs-owned distinction, legitimate metadata-only
  book discovery for Want to Read (never pirated sources or download
  links), reading sessions and statistics that are never fabricated,
  gentle (never guilt-inducing) reading goals, and a reading journal —
  all reusing FELIX's existing dock, widget, theme, and FELIX AI
  tool-calling systems. See `docs/BOOKS.md`, `docs/BOOKS_ARCHITECTURE.md`,
  and `docs/BOOKS_TESTING.md`.

## Quick start

```bash
npm install
npm run tauri:dev
```

This project was built and verified inside a Linux cloud container
(Tauri's Linux/WebKitGTK target stands in for Windows during
development — see `docs/WINDOWS_BUILD.md` for exactly what that
verified and what still needs a pass on real Windows). **To build the
actual Windows installer, follow `docs/WINDOWS_BUILD.md` on a Windows
machine** — this container cannot produce a `.msi`/`.exe`.

## Scripts

| Command | What it does |
|---|---|
| `npm run tauri:dev` | Launch the real desktop app with hot reload |
| `npm run tauri:build` | Build the production Windows installer (MSI + NSIS) |
| `npm run dev` | Vite dev server only (frontend, no native shell) |
| `npm run build` | Type-check + build the frontend bundle |
| `npm test` | Run the automated test suite (vitest) |

## Documentation

- [`ARCHITECTURE.md`](./ARCHITECTURE.md) — how the pieces fit, and how to
  add a new module without touching the foundation.
- [`DEVELOPMENT_STATUS.md`](./DEVELOPMENT_STATUS.md) — what's done, what's
  known-incomplete, and the exact next steps. Read this first when
  resuming work.
- [`docs/DATABASE.md`](./docs/DATABASE.md) — full SQLite schema reference.
- [`docs/WINDOWS_BUILD.md`](./docs/WINDOWS_BUILD.md) — what was verified
  where, and how to build/test on your Windows 11 laptop.
- [`docs/FELIX_AI.md`](./docs/FELIX_AI.md) — FELIX AI's architecture,
  how to configure a provider, and exactly what is/isn't verified in
  this build environment.
- [`docs/PRIVACY_AND_SECURITY.md`](./docs/PRIVACY_AND_SECURITY.md) —
  plain-language explanation of what leaves your device, when, and why.
- [`docs/LIFEOS.md`](./docs/LIFEOS.md) — LIFEOS's module shape, design
  decisions, and what's in/out of scope this phase.
- [`docs/CALENDAR_ARCHITECTURE.md`](./docs/CALENDAR_ARCHITECTURE.md) —
  the recurrence engine and why calendar times are stored in naive local
  civil time rather than UTC.
- [`docs/MASCOT_PIPELINE.md`](./docs/MASCOT_PIPELINE.md) — the Felix
  character brief, today's placeholder art, and the exact seam
  (`CompanionRenderer.tsx` / `animations.ts`) for swapping in
  professionally illustrated sprites per pose.
- [`docs/REMINDER_ENGINE.md`](./docs/REMINDER_ENGINE.md) — how reminders
  survive a restart and never duplicate, and Windows notification
  limitations this container can't verify.
- [`docs/LIFEOS_TESTING.md`](./docs/LIFEOS_TESTING.md) — exactly what was
  tested/screenshotted for LIFEOS, including two real bugs found and
  fixed during interactive verification.
- [`docs/BOOKS.md`](./docs/BOOKS.md) — BOOKS's feature set, product
  decisions, and the honesty constraints around highlighting, discovery,
  goals, and statistics.
- [`docs/BOOKS_ARCHITECTURE.md`](./docs/BOOKS_ARCHITECTURE.md) — the
  module's technical shape: data flow, PDF import pipeline, reader
  internals, and FELIX AI integration.
- [`docs/BOOKS_TESTING.md`](./docs/BOOKS_TESTING.md) — exactly what was
  tested/screenshotted for BOOKS, a real defect found and fixed, a
  test-harness pitfall worth recording, and the disclosed Windows gap.

## Project layout

See `ARCHITECTURE.md`'s "Frontend layering" section, or just look at
`src/` — it mirrors the spec's module list directly
(`src/modules/{home,felix-ai,books,music,planner,wellness,arcade,study,
creative,instruments,stray-kids,settings}`).
