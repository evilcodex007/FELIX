# Calendar & Recurrence Architecture — Phase 4

This covers how LIFEOS's calendar events, recurring events, and the
Yearly Planner's month grids are modeled and computed. See
`docs/LIFEOS.md` for the module as a whole and `docs/DATABASE.md`'s
`0005_lifeos.sql` section for the raw schema.

## Design decision: naive local civil time, not UTC

`calendar_events` stores start/end as naive local datetime strings (no
timezone offset baked in) plus a separate `timezone` column (an IANA
name, default `'system'`). This is deliberate, not an oversight:

- A recurring event like "every day at 9am" means *9am wall-clock time,
  every day*, including across a DST transition — the whole point is
  that the clock-face time doesn't move, even though the UTC offset
  does. Storing in UTC and converting would require detecting and
  compensating for DST transitions in the recurrence expansion logic
  itself; storing in civil time makes the recurrence math (see below)
  simple date/time arithmetic with no timezone awareness needed at all.
- This avoids adding a `chrono-tz` (IANA timezone database) dependency
  for a feature where the common case — the user's own events, in their
  own system timezone — never needs one.

**What this does and doesn't cover**: comparing "is this event happening
right now" across a genuinely different IANA timezone than the one the
app is running in is left to the frontend's own `Intl`/`Date` handling,
which is correct for the default and overwhelmingly common case
(`timezone = 'system'`) but is a known, documented scope-cut for an
event explicitly stored in a different zone (e.g. a trip-planning event
in `Asia/Kolkata` viewed from a machine set to `America/New_York`). The
Day-view "now" red-line indicator in `CalendarSection.tsx` uses the
browser's own local `Date`, which is correct for the system-timezone
case and does not attempt to re-project a non-system-timezone event's
"now" line. The reminder scheduler has the same boundary — see
`docs/REMINDER_ENGINE.md`.

## Design decision: recurrence as a JSON rule, not a rules table

A recurring event stores one JSON-encoded `RecurrenceRule` on the event
row itself (in a `recurrence_rule` column), rather than a separate
`recurring_event_rules` table the spec's suggested entity list named.
Reasoning: a rule belongs to exactly one event (a true 1:1), so a
separate table would only add a join for no normalization benefit —
SQLite has no first-class "structured JSON column with a schema" type,
but storing the serialized `RecurrenceRule` struct directly keeps the
relationship obviously 1:1 and the Rust/TS types in sync by construction
(`serde` on one side, `JSON.parse`/`JSON.stringify` on the other), the
same reasoning `docs/DATABASE.md` already documents for why habit
schedule fields live inline on the `habits` row rather than a separate
schedule table.

Occurrences of a recurring event are **never materialized into rows**.
`list_calendar_occurrences(range_start, range_end)` expands the rule
on-the-fly, in Rust, every time the Calendar section asks for a date
range — this is what the spec's "prevent duplicate recurring-event
generation" requirement actually means in this architecture: there is
nothing to duplicate, because nothing is ever written for an occurrence
beyond the one parent row.

## The recurrence engine (`src-tauri/src/recurrence.rs`)

```rust
pub enum Freq { Daily, Weekly, Monthly, Yearly }

pub struct RecurrenceRule {
    pub freq: Freq,
    pub interval: u32,       // every N days/weeks/months/years
    pub by_day: Vec<u8>,     // 0=Sun..6=Sat, for Weekly
    pub until: Option<String>,
    pub count: Option<u32>,
}
```

- `expand_in_range(rule, dtstart, range_start, range_end)` — returns
  every occurrence's start (and, for the caller, implied end) inside a
  date range. This is the function `list_calendar_occurrences` calls.
- `next_occurrence_after(rule, dtstart, after)` — returns the single
  next occurrence after a given instant. This is what the reminder
  scheduler and `save_reminder`'s `next_fire_at` computation use.
- **Month/year clamping is re-anchored to the original `dtstart` day on
  every iteration, not compounding.** A monthly event starting Jan 31
  produces Jan 31 → Feb 28 → Mar 31 → Apr 30 — each month's occurrence
  is computed from the *original* day-of-month (31), clamped to that
  month's actual length, rather than carrying forward whatever the
  previous (already-clamped) occurrence landed on. Without this, a
  naive "add a month to the last occurrence" approach would drift: Jan
  31 → Feb 28 → Mar 28 (instead of correctly recovering to 31) → Apr 28
  → forever stuck on the 28th. The same re-anchoring applies to yearly
  leap-day events (Feb 29, 2024 → Feb 28, 2025 → Feb 28, 2026, not
  silently skipping to March).
- Capped at `MAX_ITERATIONS = 10_000` as a hard safety bound against a
  pathological rule (e.g. no `until`/`count` and a `range_end` far in
  the future) looping effectively forever.

### Verified with 7 unit tests, all passing

`daily_every_day`, `daily_every_other_day`,
`weekly_by_day_mon_wed_fri` (cross-checked against real 2026 weekday
math via Python's `datetime` before writing the assertion, since 2026-01-01
is a Thursday and it's easy to get an off-by-one wrong by hand),
`monthly_end_of_month_clamps_and_recovers` (the Jan 31 → Feb 28 → Mar 31
→ Apr 30 case above), `yearly_leap_day_clamps_on_non_leap_years` (2024
→ 2025 → 2026), `next_occurrence_after_skips_past_ones`,
`until_bound_stops_expansion`.

## Yearly Planner

`YearlyPlannerSection.tsx` renders a 4×3 grid of mini month calendars for
the selected year, with category-colored dots on days that have an event
(via the same `list_calendar_occurrences` call the Calendar section
uses, just for the whole year's range). Clicking any date sets
`lifeosStore.selectedDate` and switches to the Calendar section's Day
view — see `docs/LIFEOS.md`'s "Cross-section navigation" section for why
that's one store field rather than a router.

## Calendar section: Month / Week / Day

`CalendarSection.tsx` fetches occurrences scoped to whatever range the
current view needs (not held in the global `lifeosStore`, since it's
inherently range-dependent and would otherwise need invalidation logic
for every navigation). The Day view (`DayTimeline`) renders a true
0–23 hourly grid with absolutely-positioned event blocks computed from
each occurrence's minutes-since-midnight, a separate all-day strip, and
a live "now" indicator line when viewing today.

**A real bug was found and fixed during this phase's screenshot
verification pass** (see `docs/LIFEOS_TESTING.md`): the Day view
originally replaced the *entire* hourly grid with an empty-state card
when a day had no events — whose own subtitle said "click any hour
below to add an event," except there was no "below" to click, since the
grid that would contain those hours had been removed. Fixed so the
hourly grid always renders; an empty day now shows a small, non-blocking
banner above the (still fully interactive) grid instead of replacing it.
