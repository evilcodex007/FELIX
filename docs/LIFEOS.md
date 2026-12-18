# LIFEOS — Phase 4

LIFEOS is FELIX's complete personal life management ecosystem: Yearly
Planner, Calendar, Tasks, Habits, Wellness (water + exercise), Skincare,
Study Planner (with Pomodoro), a persistent Reminder Engine, a
Notification Center, Analytics, and a private Journal — plus 8 new
desktop widgets and 8 new FELIX AI tools, all sharing one SQLite-backed
data layer. It is not a standalone web app bolted onto FELIX; it is one
module, `src/modules/lifeos/`, reusing every foundation Phase 1–3 built
(the window manager, the theme engine, the dock/widget system, FELIX
AI's tool-calling and permission model).

See `docs/CALENDAR_ARCHITECTURE.md` for calendar/recurrence specifically,
`docs/REMINDER_ENGINE.md` for the notification/scheduling engine
specifically, and `docs/DATABASE.md`'s `0005_lifeos.sql` section for the
full schema. This document covers everything else: the module's shape,
its design decisions, and how the pieces fit together.

## Where it lives

```
src/modules/lifeos/
  lifeos.css              The visual-depth utility layer (surfaces,
                           glow, nav, animations) on top of --felix-*
                           tokens — never new hardcoded colors.
  shared/ui.tsx            Card, SectionHeader, EmptyState, Chip,
                           PriorityBadge, PrimaryButton, GhostButton,
                           SegmentedControl, ProgressRing, Modal,
                           FieldLabel, TextInput, TextArea, Select —
                           every LIFEOS screen is built from these.
  LifeOsModule.tsx          The section router + sidebar nav.
  sections/                One component per section (Dashboard,
                            YearlyPlanner, Calendar, Tasks, Habits,
                            Wellness, Skincare, Study, Journal,
                            Notifications, Analytics).

src/services/lifeos.ts      Typed invoke() wrappers for every LIFEOS
                             Tauri command, grouped by feature area.
src/stores/lifeosStore.ts   One zustand store covering all LIFEOS state,
                             with a hydrate() that loads everything in
                             parallel on startup.

src-tauri/src/lifeos_types.rs        Shared serde structs.
src-tauri/src/recurrence.rs          The recurrence-rule engine (see
                                      docs/CALENDAR_ARCHITECTURE.md).
src-tauri/src/reminder_scheduler.rs  The background notification loop
                                      (see docs/REMINDER_ENGINE.md).
src-tauri/src/commands/lifeos_*.rs   One file per feature area (tasks,
                                      calendar, habits, wellness,
                                      skincare, study, reminders,
                                      journal, goals, settings,
                                      analytics) — same one-file-per-
                                      concern pattern as every other
                                      command module in this project.
```

## One module, 11 sections — not 11 dock apps

The spec's LIFEOS brief covers what reads as several separate apps
(Yearly Planner, Calendar, Tasks, Habits, ...), but the brief itself
frames it as "your whole life, one place" — a single cohesive
experience, not a collection of utilities. `LifeOsModule.tsx` is one
component with an internal `useState<LifeOsSectionId>` section router
and a persistent sidebar nav (the 11 sections), rendered inside the
existing `planner` dock app. The `wellness` dock app (which already
existed as a placeholder from Phase 1's forward-looking registry) opens
the same component pre-focused on the Wellness section, via a
zero-prop-callable default parameter:

```tsx
export function LifeOsModule({ initialSection = "dashboard" }: {
  initialSection?: LifeOsSectionId;
} = {}) { ... }

export function LifeOsWellnessEntryModule() {
  return <LifeOsModule initialSection="wellness" />;
}
```

This avoids touching `ModuleContent.tsx`'s existing zero-prop
`MODULE_COMPONENTS` typing — both `planner` and `wellness` register as
ordinary zero-prop components, one of which happens to pre-select a
section internally.

## Design system: a new utility layer, not new colors

Every LIFEOS screen is built from `shared/ui.tsx`'s primitives, which
read exclusively from the existing `var(--felix-*)` CSS custom
properties — the same rule every other FELIX module follows (see
`ARCHITECTURE.md`'s theme engine section). `lifeos.css` adds a utility
layer on top (`.lifeos-surface-1/2/3` for graduated depth, `.lifeos-glow`,
`.lifeos-nav-item`, fade/pop/shimmer animations, custom checkbox styling,
a progress-ring `stroke-dashoffset` animation), but it never introduces
a hardcoded hex color — this is what makes LIFEOS automatically re-skin
across every seasonal theme (Christmas, Halloween, Diwali, Rainy Days,
...) with zero per-theme LIFEOS code, per the spec's explicit requirement
not to build "a separate unrelated visual system for this phase."
`prefers-reduced-motion` is respected throughout.

The `Modal` primitive is deliberately `absolute inset-0` scoped to
LIFEOS's own root element, not `fixed inset-0` — a LIFEOS modal only
covers the LIFEOS window, unlike `ToolBridge.tsx`'s global tool-
confirmation modal, which genuinely needs to cover the whole desktop.

## Cross-section navigation: one field, not a router

The Yearly Planner needs to hand a clicked date off to the Calendar
section's Day view. Rather than build a generic routing/params system
for a single use case, `lifeosStore.ts` has one small
`selectedDate: string | null` field and a `setSelectedDate()` action;
`YearlyPlannerSection` sets it and switches to the Calendar section,
`CalendarSection` watches it (via a `useEffect`) and jumps to Day view
when it changes. A deliberately minimal solution to a one-off need.

## Habits: encouraging, not guilt-inducing

The spec explicitly calls for this, and it's enforced in more than one
place, not just copy:

- `toggleHabit` is a true toggle — logging a habit and un-logging it are
  the same action, so a mis-tap is never punished.
- Streak calculation treats "today, not yet logged" as neutral rather
  than breaking the streak — the day isn't over yet.
- Unlogged days render at low opacity in a neutral gray, not red/amber
  alarm colors.
- Changing a habit's `scheduleType`/`scheduleDays`/`timesPerWeek` never
  touches existing `habit_logs` rows — historical data survives a
  frequency change, per the spec's explicit requirement.
- Empty states and section copy throughout LIFEOS use warm, specific
  language instead of generic placeholders — e.g. Habits: "Every day is
  a fresh chance — no streak-shaming here." Wellness: "Tracking and
  gentle nudges — never medical advice." Journal: "Kept on this device,
  never sent anywhere automatically." Analytics: "Real numbers from your
  own activity — nothing fabricated." These aren't incidental; the
  permanent FELIX design directive calls for custom empty states
  specifically, and this project's standing rule against fabricating
  data made the exact wording of several of these non-optional.

## Wellness: tracking, not medical advice

Per the spec's explicit requirement, the Wellness section never
presents a universal medical water target, estimated calories, or any
health metric as medically accurate — water and exercise targets are
fully user-configurable (`lifeos_settings.water_daily_target_ml`,
`exercise_weekly_goal_minutes`), and the section's own subtitle says so
plainly ("Tracking and gentle nudges — never medical advice").

## Journal: local by default

`journal_entries` is never sent to a cloud AI provider automatically.
`lifeos_settings.journal_ai_context_enabled` is an explicit, off-by-
default opt-in checkbox in the Journal section itself
("Let FELIX AI read journal entries when I ask it to") — FELIX AI's
tool layer only reads journal content when this flag is on, the same
confirmation-gated permission model Phase 3 already built for every
other desktop action (see `docs/FELIX_AI.md`).

## Drag-and-drop without a new dependency

The Tasks section's manual reordering uses native HTML5 drag-and-drop
(`draggable`, `onDragStart`/`onDragOver`/`onDrop`) rather than adding a
list-reorder library — `package.json` was checked first
(`framer-motion` and `react-rnd` are the only drag-related dependencies
already present, and neither is a list-reorder tool), consistent with
this project's preference for the smallest honest solution over a new
dependency for one feature.

## FELIX AI tools added this phase

Eight new tools extend Phase 3's fixed tool catalog (see
`docs/FELIX_AI.md` for the permission model these inherit unchanged):
`create_event`, `get_today_schedule`, `get_week_summary`, `log_habit`,
`log_water`, `log_exercise`, `complete_skincare_routine`,
`create_reminder`. Only `get_today_schedule` and `get_week_summary` join
`list_tasks` as confirmation-free by default (pure reads); everything
else that writes data keeps Phase 3's default confirmation prompt. Every
tool executes directly against SQLite in `commands/ai.rs` — there is no
new frontend delegation path, since all the data it touches already
lives in tables these commands can reach directly (unlike `open_app` or
`change_theme`, which must reach into frontend-only state).

## Desktop widgets added this phase

Eight new `WidgetType`s (today-schedule, task-progress, habit-tracker,
water-tracker, next-reminder, study-timer, monthly-calendar,
weekly-goals), each a new file in `src/widgets/` following
`ClockWidget.tsx`'s exact established convention (zero-prop,
`rounded-2xl`/`backdrop-blur-md`/`var(--felix-widget-bg)`), each reading
live from `useLifeOsStore`. The Water Tracker widget includes a
"+250ml" quick-log button directly in the widget — the one new widget
that's interactive rather than read-only, verified round-tripping
through `logWater()` → the Rust `add_water_log` command → SQLite → the
store → the widget re-rendering, in the same session this was built.
Registered in `widgetTypes.ts` and `widgetRegistry.ts` exactly like
every existing widget — no changes to `WidgetLayer.tsx`'s rendering or
the desktop context menu's "Add widget" gallery mechanism were needed.

## Companion reactions

`lifeosStore.ts` calls `emitCompanionReaction()` (Phase 3's
cross-window event bridge, `src/services/companionBridge.ts`) on three
completion moments: a task transitioning to completed, a habit being
logged (not un-logged — only the positive transition), and a skincare
routine's last step being checked off. These are deliberately the three
clearest, most "finished something" moments in LIFEOS, rather than every
possible state change, to keep the companion's reactions meaningful
instead of constant.

## What's explicitly out of scope this phase

- Real push-style OS toast notifications on Windows are architected and
  implemented (`tauri-plugin-notification`), but **Windows' own
  notification/background-execution limitations are not something this
  Linux container can verify** — see `docs/REMINDER_ENGINE.md`'s
  "Known limitations" section and `docs/WINDOWS_BUILD.md`.
- Non-`'system'` timezone events are stored and displayed correctly, but
  the reminder scheduler's "is this due right now" check only fires
  accurately for `timezone = 'system'` reminders — see
  `docs/CALENDAR_ARCHITECTURE.md` and `docs/REMINDER_ENGINE.md` for the
  exact boundary.
- No `chrono-tz`/IANA-timezone-database dependency was added — see
  `docs/CALENDAR_ARCHITECTURE.md` for why naive local time plus a
  stored timezone string was chosen instead, and what that does and
  doesn't cover.
