# LIFEOS Testing & Verification — Phase 4

Same spirit as `docs/WINDOWS_BUILD.md`'s "What was already verified" —
this isn't "trust me," here's precisely what ran and what it proved.

## Automated tests

```bash
cd src-tauri && cargo check   # clean — only 3 pre-existing, unrelated warnings
cargo test                    # 29 passed, 0 failed
cd .. && npx tsc --noEmit     # 0 errors
npx vitest run --config vitest.config.ts   # 3 files, 17 passed
npm run build                 # tsc -b && vite build — succeeds
```

The 29 Rust tests are all of Phase 1–3's existing suite plus 7 new
`recurrence` tests (see `docs/CALENDAR_ARCHITECTURE.md`) and one updated
`ai::tools` test (renamed and widened to cover the 2 new confirmation-
free tools this phase added — `get_today_schedule`, `get_week_summary` —
alongside the pre-existing `list_tasks`). Zero regressions in the
existing suite. The 17 vitest tests are unchanged from Phase 2/3
(window-store, widget-store, theme-registry) — LIFEOS didn't add new
frontend unit tests this phase, relying instead on `tsc --noEmit` plus
the interactive verification pass below, consistent with this project's
existing testing mix (Rust gets unit tests for pure logic like
recurrence math; frontend correctness is verified by compiling + running
the real app, not by unit-testing React components in isolation).

The `0005_lifeos.sql` migration itself was validated separately, before
ever being wired into `main.rs`: chain-applying all five `.sql` files in
order against a fresh temporary SQLite database via Python's `sqlite3`
module (this container has no `sqlite3` CLI binary). The first attempt
caught a real bug — `duplicate column name: updated_at`, because `tasks`
and `journal_entries` already had that column from
`0002_future_modules.sql` — fixed by removing the two redundant `ALTER
TABLE` lines, then re-validated clean.

## Interactive verification: the real app, under Xvfb

Per the permanent FELIX design directive ("take screenshots of actual
running application screens and inspect them before declaring
completion"), the actual Tauri binary was built and launched — not just
compiled — against the real Vite dev server, under Xvfb (headless X),
driven with `xdotool` (synthetic clicks/mouse movement) and `import`
(screenshot capture), the same method `docs/WINDOWS_BUILD.md` already
established for Phase 1–3.

**Confirmed working, with screenshots, this phase:**

- Migration 5 applies cleanly on a real app launch (`applied database
  migration 5` in the log).
- All 11 LIFEOS sections render with real content, not placeholders:
  Dashboard (editorial greeting/quick-add/schedule/streaks/wellness
  layout), Yearly Planner (full 12-month grid, year navigation),
  Calendar in all three view modes (Month, Week, Day — including the
  Day view's live hourly timeline with a real "now" indicator), Tasks
  (filter tabs, category/priority chips, the full New Task modal with
  subtasks), Habits ("no streak-shaming" empty-state copy), Wellness
  (water ring + quick-add buttons, exercise weekly progress), Skincare
  ("your beauty journal" framing), Study Planner (working Pomodoro
  timer — started, visibly counted down from 25:00 to 24:59 with the
  circular progress ring advancing, paused), Journal (the local-only
  privacy notice and its lock icon), Notifications ("all caught up"
  empty state), Analytics ("nothing fabricated" empty state with
  7/30/90-day range controls).
- The sidebar nav, section routing, and both dock entry points
  (`planner` → Dashboard, `wellness` → Wellness section pre-focused)
  all work as designed.
- The widget gallery (desktop right-click → Add widget) lists all 11
  widget types including the 8 new ones (Today's Schedule, Task
  Progress, Habit Tracker, Water Tracker, Next Reminder, Study Timer,
  Monthly Calendar, Weekly Goals) with correct icons.
- Three of the new widgets were actually added to the desktop and
  confirmed rendering live data: Today's Schedule ("Nothing scheduled"),
  Habit Tracker ("No habits yet"), and Water Tracker — the last one
  interactively: its "+250ml" quick-add button was clicked, and the
  widget updated from "0ml" to "250ml" live, a real round trip through
  `logWater()` → the `add_water_log` Rust command → SQLite →
  `lifeosStore` → the widget re-rendering, not a mock.
- The companion reacted with its idle "sleepy" (Zz) animation during
  this session, confirming Phase 2/3's companion idle-behavior state
  machine still functions unaffected by this phase's changes.

**Two real bugs were found and fixed during this pass** (not caught by
any unit test, exactly the scenario this interactive step exists for):

1. **Calendar Day view hid its own instructions.** When a day had no
   events, the entire hourly timeline was replaced by an empty-state
   card reading "Nothing scheduled — click any hour below to add an
   event" — except the hours it told you to click didn't exist, because
   the grid containing them had been removed by the same condition.
   Fixed in `CalendarSection.tsx`: the hourly grid now always renders;
   an empty day shows a small banner above it instead of replacing it.
   See `docs/CALENDAR_ARCHITECTURE.md`.
2. **Native `<select>` elements ignored their CSS styling entirely.**
   `shared/ui.tsx`'s `Select` component set a dark background via an
   inline `style`, but WebKitGTK (this container's Tauri webview engine)
   renders a bare `<select>` with the native GTK form-control theme
   regardless of CSS background — it appeared as a jarring plain white
   box in the middle of an otherwise fully dark-themed app (visible on
   Tasks' sort dropdown, the New Task modal's priority/category
   dropdowns, and the Settings window's existing dropdowns, which share
   the same underlying issue). Fixed by adding `appearance-none` plus a
   custom `ChevronDown` icon and `colorScheme: "dark"`, so the control is
   actually styled by CSS instead of falling back to the native theme.
   This fix is in the shared `Select` primitive, so it applies to every
   dropdown built from it project-wide, not just LIFEOS's own screens.

Both fixes were verified live in the same session — re-screenshotted
after each change (Vite's HMR picked up the edits in the already-running
dev server) and confirmed resolved before moving on.

## What this container could not verify

Identical boundary to every prior phase's testing docs — see
`docs/WINDOWS_BUILD.md`'s and `docs/FELIX_AI.md`'s "what this Linux run
cannot verify" sections, which apply unchanged:

- True window transparency and DWM-specific rendering.
- Actual Windows OS toast notifications appearing on screen (this
  container's headless WebKitGTK target has no notification daemon at
  all — see `docs/REMINDER_ENGINE.md`'s "Known limitations" for exactly
  what was verified structurally instead).
- Windows' notification throttling/Focus-Assist/battery-saver
  interactions with the reminder scheduler.
- A real non-system-timezone reminder firing at the correct wall-clock
  moment in its own zone (documented, deliberate scope-cut — see
  `docs/CALENDAR_ARCHITECTURE.md` and `docs/REMINDER_ENGINE.md`).

**These need a pass on the actual HP Victus Windows laptop** — see
`docs/WINDOWS_BUILD.md`'s existing checklist, which this phase adds to
rather than replaces (LIFEOS-specific items: confirm a real Windows
toast notification appears for a due reminder, confirm it survives an
actual app restart without duplicating, confirm quiet hours are honored
against the system clock).
