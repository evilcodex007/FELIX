//! A real, restart-surviving reminder/notification engine.
//!
//! This explicitly does **not** rely on a React `setInterval` or an open
//! browser window: it is a `tauri::async_runtime::spawn`'d background
//! loop that polls SQLite directly, so reminders still fire while the
//! main window is hidden (closed to tray) and correctly resume after
//! FELIX restarts, because all "have we already notified for this
//! occurrence" state lives in the `notification_history` table (keyed by
//! a unique `dedupe_key`), not in memory.
//!
//! **Known limitation** (documented again in `docs/REMINDER_ENGINE.md`):
//! the scheduler reasons in the machine's local civil time. A reminder
//! or event whose `timezone` column names a zone other than `"system"`
//! is still stored and shown correctly, but the scheduler does not
//! currently fire it with that zone's own wall clock — only
//! `"system"`-zone reminders are polled for firing. Windows' own
//! background-execution limits (app suspended while fully closed rather
//! than minimized to tray, Focus Assist suppressing toasts, etc.) apply
//! on top of this and are outside FELIX's control.

use crate::recurrence::RecurrenceRule;
use crate::state::AppState;
use chrono::{Local, NaiveDateTime, NaiveTime};
use rusqlite::params;
use std::time::Duration as StdDuration;
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_notification::NotificationExt;

const TICK_INTERVAL: StdDuration = StdDuration::from_secs(30);

pub fn spawn(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        loop {
            tick(&app);
            tokio::time::sleep(TICK_INTERVAL).await;
        }
    });
}

fn tick(app: &AppHandle) {
    let state = app.state::<AppState>();
    let now = Local::now().naive_local();

    let quiet = match is_quiet_hours(&state, now) {
        Ok(q) => q,
        Err(e) => {
            eprintln!("[felix] reminder scheduler: failed to read quiet hours: {e}");
            false
        }
    };

    if let Err(e) = fire_due_reminders(app, &state, now, quiet) {
        eprintln!("[felix] reminder scheduler: fire_due_reminders failed: {e}");
    }
    if !quiet {
        if let Err(e) = notify_tasks_due_today(app, &state, now) {
            eprintln!("[felix] reminder scheduler: notify_tasks_due_today failed: {e}");
        }
        if let Err(e) = notify_events_starting_soon(app, &state, now) {
            eprintln!("[felix] reminder scheduler: notify_events_starting_soon failed: {e}");
        }
    }
}

fn is_quiet_hours(state: &AppState, now: NaiveDateTime) -> Result<bool, rusqlite::Error> {
    let conn = state.db.conn.lock().unwrap();
    let (enabled, start, end): (i64, String, String) = conn.query_row(
        "SELECT quiet_hours_enabled, quiet_hours_start, quiet_hours_end FROM lifeos_settings WHERE id = 1",
        [],
        |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
    )?;
    if enabled == 0 {
        return Ok(false);
    }
    let parse = |s: &str| -> Option<NaiveTime> { NaiveTime::parse_from_str(s, "%H:%M").ok() };
    let (Some(start_t), Some(end_t)) = (parse(&start), parse(&end)) else {
        return Ok(false);
    };
    let t = now.time();
    Ok(if start_t <= end_t {
        t >= start_t && t < end_t
    } else {
        // Wraps past midnight, e.g. 22:00 .. 07:00.
        t >= start_t || t < end_t
    })
}

/// Inserts a notification_history row if `dedupe_key` hasn't been used
/// before, and only then actually shows an OS notification — this is
/// what guarantees no duplicate notification ever reaches the user, even
/// across a restart mid-tick.
fn notify_once(
    app: &AppHandle,
    state: &AppState,
    dedupe_key: &str,
    reminder_id: Option<&str>,
    title: &str,
    body: Option<&str>,
    category: &str,
    linked_type: Option<&str>,
    linked_id: Option<&str>,
) -> Result<bool, rusqlite::Error> {
    let conn = state.db.conn.lock().unwrap();
    let inserted = conn.execute(
        "INSERT OR IGNORE INTO notification_history
            (id, reminder_id, dedupe_key, title, body, category, linked_type, linked_id)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
        params![
            uuid::Uuid::new_v4().to_string(),
            reminder_id,
            dedupe_key,
            title,
            body,
            category,
            linked_type,
            linked_id,
        ],
    )?;
    drop(conn);

    if inserted > 0 {
        let mut builder = app.notification().builder().title(title);
        if let Some(b) = body {
            builder = builder.body(b);
        }
        if let Err(e) = builder.show() {
            eprintln!("[felix] failed to show OS notification: {e}");
        }
        let _ = app.emit("felix://notification-created", title);
    }
    Ok(inserted > 0)
}

fn fire_due_reminders(
    app: &AppHandle,
    state: &AppState,
    now: NaiveDateTime,
    quiet: bool,
) -> Result<(), rusqlite::Error> {
    let now_str = now.format("%Y-%m-%dT%H:%M:%S").to_string();
    struct Due {
        id: String,
        label: String,
        body: Option<String>,
        category: String,
        linked_type: Option<String>,
        linked_id: Option<String>,
        kind: String,
        recurrence_rule: Option<String>,
        fire_at: Option<String>,
        next_fire_at: Option<String>,
    }

    let due: Vec<Due> = {
        let conn = state.db.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, label, body, category, linked_type, linked_id, kind, recurrence_rule, fire_at, next_fire_at
             FROM reminders
             WHERE enabled = 1
               AND timezone = 'system'
               AND (snoozed_until IS NULL OR snoozed_until <= ?1)
               AND (
                 (kind = 'one_time' AND fire_at IS NOT NULL AND fire_at <= ?1 AND last_fired_at IS NULL)
                 OR (kind = 'recurring' AND next_fire_at IS NOT NULL AND next_fire_at <= ?1)
               )",
        )?;
        let rows = stmt.query_map(params![now_str], |row| {
            Ok(Due {
                id: row.get(0)?,
                label: row.get(1)?,
                body: row.get(2)?,
                category: row.get(3)?,
                linked_type: row.get(4)?,
                linked_id: row.get(5)?,
                kind: row.get(6)?,
                recurrence_rule: row.get(7)?,
                fire_at: row.get(8)?,
                next_fire_at: row.get(9)?,
            })
        })?;
        rows.collect::<Result<Vec<_>, _>>()?
    };

    for reminder in due {
        let occurrence = reminder
            .next_fire_at
            .clone()
            .or_else(|| reminder.fire_at.clone())
            .unwrap_or_else(|| now_str.clone());
        let dedupe_key = format!("reminder:{}:{}", reminder.id, occurrence);

        if !quiet {
            notify_once(
                app,
                state,
                &dedupe_key,
                Some(&reminder.id),
                &reminder.label,
                reminder.body.as_deref(),
                &reminder.category,
                reminder.linked_type.as_deref(),
                reminder.linked_id.as_deref(),
            )?;
        } else {
            // Deliberately do not update bookkeeping: the reminder stays
            // due and will be picked up (and only then marked fired) on
            // the first tick after quiet hours end.
            continue;
        }

        let conn = state.db.conn.lock().unwrap();
        if reminder.kind == "one_time" {
            conn.execute(
                "UPDATE reminders SET last_fired_at = ?1, enabled = 0, updated_at = ?1 WHERE id = ?2",
                params![now_str, reminder.id],
            )?;
        } else {
            let next = reminder
                .recurrence_rule
                .as_deref()
                .and_then(RecurrenceRule::parse)
                .and_then(|rule| {
                    let anchor = occurrence
                        .parse::<NaiveDateTime>()
                        .unwrap_or(now);
                    crate::recurrence::next_occurrence_after(&rule, anchor, now)
                });
            match next {
                Some(next_dt) => {
                    conn.execute(
                        "UPDATE reminders SET last_fired_at = ?1, next_fire_at = ?2, updated_at = ?1 WHERE id = ?3",
                        params![now_str, next_dt.format("%Y-%m-%dT%H:%M:%S").to_string(), reminder.id],
                    )?;
                }
                None => {
                    conn.execute(
                        "UPDATE reminders SET last_fired_at = ?1, enabled = 0, updated_at = ?1 WHERE id = ?2",
                        params![now_str, reminder.id],
                    )?;
                }
            }
        }
    }

    Ok(())
}

fn notify_tasks_due_today(
    app: &AppHandle,
    state: &AppState,
    now: NaiveDateTime,
) -> Result<(), rusqlite::Error> {
    let today = now.format("%Y-%m-%d").to_string();
    struct TaskDue {
        id: String,
        title: String,
    }
    let tasks: Vec<TaskDue> = {
        let conn = state.db.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, title FROM tasks WHERE completed = 0 AND due_date = ?1",
        )?;
        let rows = stmt.query_map(params![today], |row| {
            Ok(TaskDue { id: row.get(0)?, title: row.get(1)? })
        })?;
        rows.collect::<Result<Vec<_>, _>>()?
    };
    for task in tasks {
        let dedupe_key = format!("task-due:{}:{}", task.id, today);
        notify_once(
            app,
            state,
            &dedupe_key,
            None,
            "Task due today",
            Some(&task.title),
            "task",
            Some("task"),
            Some(&task.id),
        )?;
    }
    Ok(())
}

fn notify_events_starting_soon(
    app: &AppHandle,
    state: &AppState,
    now: NaiveDateTime,
) -> Result<(), rusqlite::Error> {
    // Non-recurring events only here; recurring-event reminders are
    // handled through the `reminders` table once the user attaches one
    // (Section 11 of the LIFEOS brief ties "reminder" to a first-class
    // reminder, not an implicit per-event alarm).
    let window_end = (now + chrono::Duration::minutes(15))
        .format("%Y-%m-%dT%H:%M:%S")
        .to_string();
    let now_str = now.format("%Y-%m-%dT%H:%M:%S").to_string();
    struct Soon {
        id: String,
        title: String,
        start_at: String,
    }
    let events: Vec<Soon> = {
        let conn = state.db.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, title, start_at FROM calendar_events
             WHERE recurring_rule IS NULL
               AND all_day = 0
               AND start_at >= ?1 AND start_at <= ?2",
        )?;
        let rows = stmt.query_map(params![now_str, window_end], |row| {
            Ok(Soon { id: row.get(0)?, title: row.get(1)?, start_at: row.get(2)? })
        })?;
        rows.collect::<Result<Vec<_>, _>>()?
    };
    for event in events {
        let dedupe_key = format!("event-soon:{}:{}", event.id, event.start_at);
        notify_once(
            app,
            state,
            &dedupe_key,
            None,
            "Starting soon",
            Some(&event.title),
            "event",
            Some("event"),
            Some(&event.id),
        )?;
    }
    Ok(())
}
