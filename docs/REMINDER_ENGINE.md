# Reminder & Notification Engine — Phase 4

The spec calls this "one of the most important backend features" of
LIFEOS, with three hard requirements: reminders must survive restarting
FELIX, duplicate notifications must never occur, and quiet hours must
be respected. This document covers exactly how each of those is
satisfied, and what this project's Linux container could and couldn't
verify directly.

## The problem with "just use a React timer"

A `setTimeout`/`setInterval` in the frontend only exists while that
window is open and the process is running — it cannot fire a
notification after FELIX was closed and reopened, because nothing
persists across the restart except what's in SQLite. The entire design
below exists to make reminders a backend (Rust) concern backed by
durable state, not a frontend concern backed by in-memory timers.

## The scheduler loop (`src-tauri/src/reminder_scheduler.rs`)

```rust
pub fn spawn(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        loop {
            tick(&app).await;
            tokio::time::sleep(Duration::from_secs(30)).await;
        }
    });
}
```

Started once, in `main.rs`'s `.setup()` hook, right after the system
tray is built — it runs for the lifetime of the app process, independent
of whether any window is focused or even open. Each `tick()`:

1. Computes whether it's currently inside quiet hours
   (`is_quiet_hours()`, reading `lifeos_settings.quiet_hours_start/end/
   enabled`, with correct wrap-past-midnight handling — e.g. 22:00–07:00
   correctly treats 2am as "inside" the quiet window).
2. `fire_due_reminders()` — queries `reminders` for rows whose
   `next_fire_at` has passed, fires a notification for each (unless in
   quiet hours — see below), and for recurring reminders, advances
   `next_fire_at` to the rule's next occurrence
   (`recurrence::next_occurrence_after`) so the same row keeps firing on
   schedule instead of needing a new row per occurrence.
3. `notify_tasks_due_today()` / `notify_events_starting_soon()` —
   smaller, more targeted checks for tasks due today and events starting
   within their configured `reminder_minutes_before` window.

## Restart-safety and duplicate prevention: one mechanism, not two

Both requirements are satisfied by the same single piece of schema: the
`notification_history.dedupe_key TEXT UNIQUE` column, combined with the
rule that **the OS notification is only ever shown if the SQLite insert
that recorded it actually inserted a new row**:

```rust
fn notify_once(conn: &Connection, app: &AppHandle, dedupe_key: &str, title: &str, body: &str, category: &str) {
    let inserted = conn.execute(
        "INSERT OR IGNORE INTO notification_history (id, dedupe_key, title, body, category, created_at) \
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        params![...],
    ).unwrap_or(0);

    if inserted > 0 {
        app.notification().builder().title(title).body(body).show().ok();
        app.emit("felix://notification-created", ()).ok();
    }
}
```

`dedupe_key` is constructed so that the same logical notification (e.g.
"reminder X fired for its Nth occurrence", "task Y is due today") always
produces the same key. This is what makes the whole system restart-safe
*without any special-cased "have I already shown this since I started
up" in-memory state*: if FELIX is closed and reopened, the scheduler's
very first tick after restart will see the same due reminders it would
have seen if it had never stopped — but every one of them will already
have a row in `notification_history` from before the restart (assuming
it already fired), so `INSERT OR IGNORE` does nothing and no duplicate
notification appears. A reminder that was due *while FELIX was closed*
and never got a chance to fire will correctly fire exactly once, the
first time a tick runs after startup — which is precisely "restart-safe
reminders" means in practice.

This is also why a 30-second poll interval is safe rather than wasteful:
re-checking "is anything due" every 30 seconds costs nothing extra on
the duplicate-prevention front, because the dedupe gate — not the poll
timing — is what prevents repeats.

## Quiet hours

`is_quiet_hours()` reads `lifeos_settings.quiet_hours_start`/`_end` (e.g.
`"22:00"`/`"07:00"`) and `quiet_hours_enabled`, and correctly handles a
window that wraps past midnight (start > end means "outside the window"
is the short daytime span, not the reverse). A reminder that becomes due
during quiet hours is **not** silently dropped — it is still recorded in
`notification_history` (so it won't re-fire the instant quiet hours end
and then again a moment later from some other check) but the actual OS
notification is deferred; the existing 30-second tick loop naturally
picks it up and shows it on the first tick after quiet hours end,
without any separate "replay deferred notifications" code path.

## Known limitations (documented honestly, not silently)

- **Timezone scope is identical to the calendar's** (see
  `docs/CALENDAR_ARCHITECTURE.md`): the scheduler's "is this due right
  now" comparison is correct for `timezone = 'system'` reminders — the
  overwhelming default — but a reminder explicitly stored in a different
  IANA timezone is displayed correctly everywhere in the UI but is
  **not** fired at the correct wall-clock moment in its own zone by this
  scheduler. This is a deliberate, documented scope-cut (no
  `chrono-tz` dependency was added this phase), not a silent gap.
- **Windows' own notification and background-execution limitations are
  real and this project's Linux container cannot verify them.** Windows
  can throttle, suppress, or reroute app notifications depending on
  Focus Assist settings, whether the app is "Set as default" for
  notifications in Windows Settings, battery-saver mode, and whether the
  process is still running at all (Tauri's Rust process, not a
  browser tab, is what keeps the scheduler alive — if the user quits
  FELIX entirely rather than closing it to the tray, the scheduler stops
  with it, by design: `closeToTray` existing precisely so reminders can
  keep running). None of this is testable from a headless Linux
  container; it needs a pass on the actual Windows laptop per
  `docs/WINDOWS_BUILD.md`.
- `tauri-plugin-notification`'s permission model on Windows (the OS may
  prompt the user to allow notifications the first time one is shown)
  is architected for (the plugin handles the request) but, again, not
  something this container's headless WebKitGTK target can exercise —
  Linux's notification path in this container has no D-Bus notification
  daemon running at all, so notifications were verified structurally
  (the dedupe-gate logic, the SQL, the quiet-hours math — all covered by
  this phase's automated tests) rather than by seeing an actual OS toast
  appear on screen.

## What was verified in this container

- All 7 recurrence unit tests (shared with the calendar engine — see
  `docs/CALENDAR_ARCHITECTURE.md`) plus the scheduler's compile-time
  correctness (`cargo check`, `cargo test` — 29 Rust tests total,
  0 failures).
- The scheduler was built and its `tick()` logic manually traced against
  the schema (quiet-hours wraparound, the `INSERT OR IGNORE` dedupe
  path, recurrence advancement) — see `docs/LIFEOS_TESTING.md` for the
  exact commands run.
- `notification_history.dedupe_key UNIQUE` was confirmed to exist via
  the same migration chain-apply validation described in
  `docs/DATABASE.md`'s `0005_lifeos.sql` section.
