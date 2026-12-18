use crate::lifeos_types::{NotificationRecord, ReminderRecord};
use crate::recurrence::RecurrenceRule;
use crate::state::AppState;
use chrono::NaiveDateTime;
use rusqlite::params;
use tauri::State;

fn db_err<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

#[tauri::command]
pub fn list_reminders(state: State<AppState>) -> Result<Vec<ReminderRecord>, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let mut stmt = conn
        .prepare(
            "SELECT id, label, body, schedule_rule, kind, fire_at, recurrence_rule, category,
                    linked_type, linked_id, enabled, timezone, last_fired_at, next_fire_at,
                    snoozed_until, created_at
             FROM reminders ORDER BY COALESCE(next_fire_at, fire_at) ASC",
        )
        .map_err(db_err)?;
    let rows = stmt
        .query_map([], |row| {
            Ok(ReminderRecord {
                id: row.get(0)?,
                label: row.get(1)?,
                body: row.get(2)?,
                schedule_rule: row.get(3)?,
                kind: row.get(4)?,
                fire_at: row.get(5)?,
                recurrence_rule: row.get(6)?,
                category: row.get(7)?,
                linked_type: row.get(8)?,
                linked_id: row.get(9)?,
                enabled: row.get::<_, i64>(10)? != 0,
                timezone: row.get(11)?,
                last_fired_at: row.get(12)?,
                next_fire_at: row.get(13)?,
                snoozed_until: row.get(14)?,
                created_at: row.get(15)?,
            })
        })
        .map_err(db_err)?;
    rows.collect::<Result<Vec<_>, _>>().map_err(db_err)
}

/// Saves a reminder, computing `next_fire_at` from its one-time
/// `fire_at` or its recurrence rule so the scheduler never has to parse
/// rules on every tick.
#[tauri::command]
pub fn save_reminder(state: State<AppState>, reminder: ReminderRecord) -> Result<(), String> {
    let next_fire_at = if reminder.kind == "recurring" {
        reminder
            .recurrence_rule
            .as_deref()
            .and_then(RecurrenceRule::parse)
            .zip(reminder.fire_at.as_deref().and_then(|s| {
                NaiveDateTime::parse_from_str(s, "%Y-%m-%dT%H:%M:%S")
                    .or_else(|_| NaiveDateTime::parse_from_str(s, "%Y-%m-%dT%H:%M"))
                    .ok()
            }))
            .map(|(_, dtstart)| dtstart.format("%Y-%m-%dT%H:%M:%S").to_string())
    } else {
        reminder.fire_at.clone()
    };

    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute(
        "INSERT INTO reminders (id, label, body, schedule_rule, enabled, kind, fire_at,
            recurrence_rule, category, linked_type, linked_id, timezone, next_fire_at,
            snoozed_until, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, datetime('now'), datetime('now'))
         ON CONFLICT (id) DO UPDATE SET
            label = excluded.label,
            body = excluded.body,
            schedule_rule = excluded.schedule_rule,
            enabled = excluded.enabled,
            kind = excluded.kind,
            fire_at = excluded.fire_at,
            recurrence_rule = excluded.recurrence_rule,
            category = excluded.category,
            linked_type = excluded.linked_type,
            linked_id = excluded.linked_id,
            timezone = excluded.timezone,
            next_fire_at = excluded.next_fire_at,
            snoozed_until = excluded.snoozed_until,
            updated_at = datetime('now')",
        params![
            reminder.id,
            reminder.label,
            reminder.body,
            reminder.schedule_rule,
            reminder.enabled as i64,
            reminder.kind,
            reminder.fire_at,
            reminder.recurrence_rule,
            reminder.category,
            reminder.linked_type,
            reminder.linked_id,
            reminder.timezone,
            next_fire_at,
            reminder.snoozed_until,
        ],
    )
    .map_err(db_err)?;
    Ok(())
}

#[tauri::command]
pub fn delete_reminder(state: State<AppState>, id: String) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute("DELETE FROM reminders WHERE id = ?1", params![id])
        .map_err(db_err)?;
    Ok(())
}

#[tauri::command]
pub fn snooze_reminder(state: State<AppState>, id: String, until: String) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute(
        "UPDATE reminders SET snoozed_until = ?1, updated_at = datetime('now') WHERE id = ?2",
        params![until, id],
    )
    .map_err(db_err)?;
    Ok(())
}

#[tauri::command]
pub fn list_notifications(state: State<AppState>, unread_only: bool) -> Result<Vec<NotificationRecord>, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let sql = if unread_only {
        "SELECT id, reminder_id, title, body, category, linked_type, linked_id, created_at,
                read_at, dismissed_at, snoozed_until
         FROM notification_history WHERE read_at IS NULL AND dismissed_at IS NULL
         ORDER BY created_at DESC LIMIT 200"
    } else {
        "SELECT id, reminder_id, title, body, category, linked_type, linked_id, created_at,
                read_at, dismissed_at, snoozed_until
         FROM notification_history ORDER BY created_at DESC LIMIT 200"
    };
    let mut stmt = conn.prepare(sql).map_err(db_err)?;
    let rows = stmt
        .query_map([], |row| {
            Ok(NotificationRecord {
                id: row.get(0)?,
                reminder_id: row.get(1)?,
                title: row.get(2)?,
                body: row.get(3)?,
                category: row.get(4)?,
                linked_type: row.get(5)?,
                linked_id: row.get(6)?,
                created_at: row.get(7)?,
                read_at: row.get(8)?,
                dismissed_at: row.get(9)?,
                snoozed_until: row.get(10)?,
            })
        })
        .map_err(db_err)?;
    rows.collect::<Result<Vec<_>, _>>().map_err(db_err)
}

#[tauri::command]
pub fn mark_notification_read(state: State<AppState>, id: String) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute(
        "UPDATE notification_history SET read_at = datetime('now') WHERE id = ?1 AND read_at IS NULL",
        params![id],
    )
    .map_err(db_err)?;
    Ok(())
}

#[tauri::command]
pub fn dismiss_notification(state: State<AppState>, id: String) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute(
        "UPDATE notification_history SET dismissed_at = datetime('now') WHERE id = ?1",
        params![id],
    )
    .map_err(db_err)?;
    Ok(())
}

#[tauri::command]
pub fn mark_all_notifications_read(state: State<AppState>) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute(
        "UPDATE notification_history SET read_at = datetime('now') WHERE read_at IS NULL",
        [],
    )
    .map_err(db_err)?;
    Ok(())
}
