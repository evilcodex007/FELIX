use crate::lifeos_types::{HabitLogRecord, HabitRecord};
use crate::state::AppState;
use rusqlite::params;
use tauri::State;

fn db_err<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

#[tauri::command]
pub fn list_habits(state: State<AppState>) -> Result<Vec<HabitRecord>, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let mut stmt = conn
        .prepare(
            "SELECT id, name, category, target_per_day, schedule_type, schedule_days,
                    times_per_week, color, icon, notes, archived, paused, sort_order, created_at
             FROM habits ORDER BY sort_order ASC, created_at ASC",
        )
        .map_err(db_err)?;
    let rows = stmt
        .query_map([], |row| {
            Ok(HabitRecord {
                id: row.get(0)?,
                name: row.get(1)?,
                category: row.get(2)?,
                target_per_day: row.get(3)?,
                schedule_type: row.get(4)?,
                schedule_days: row.get(5)?,
                times_per_week: row.get(6)?,
                color: row.get(7)?,
                icon: row.get(8)?,
                notes: row.get(9)?,
                archived: row.get::<_, i64>(10)? != 0,
                paused: row.get::<_, i64>(11)? != 0,
                sort_order: row.get(12)?,
                created_at: row.get(13)?,
            })
        })
        .map_err(db_err)?;
    rows.collect::<Result<Vec<_>, _>>().map_err(db_err)
}

#[tauri::command]
pub fn save_habit(state: State<AppState>, habit: HabitRecord) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute(
        "INSERT INTO habits (id, name, category, target_per_day, schedule_type, schedule_days,
            times_per_week, color, icon, notes, archived, paused, sort_order, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, datetime('now'))
         ON CONFLICT (id) DO UPDATE SET
            name = excluded.name,
            category = excluded.category,
            target_per_day = excluded.target_per_day,
            schedule_type = excluded.schedule_type,
            schedule_days = excluded.schedule_days,
            times_per_week = excluded.times_per_week,
            color = excluded.color,
            icon = excluded.icon,
            notes = excluded.notes,
            archived = excluded.archived,
            paused = excluded.paused,
            sort_order = excluded.sort_order",
        params![
            habit.id,
            habit.name,
            habit.category,
            habit.target_per_day,
            habit.schedule_type,
            habit.schedule_days,
            habit.times_per_week,
            habit.color,
            habit.icon,
            habit.notes,
            habit.archived as i64,
            habit.paused as i64,
            habit.sort_order,
        ],
    )
    .map_err(db_err)?;
    Ok(())
}

#[tauri::command]
pub fn delete_habit(state: State<AppState>, id: String) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute("DELETE FROM habits WHERE id = ?1", params![id])
        .map_err(db_err)?;
    Ok(())
}

#[tauri::command]
pub fn list_habit_logs(state: State<AppState>, since: Option<String>) -> Result<Vec<HabitLogRecord>, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let sql = if since.is_some() {
        "SELECT id, habit_id, logged_at, value FROM habit_logs WHERE logged_at >= ?1 ORDER BY logged_at ASC"
    } else {
        "SELECT id, habit_id, logged_at, value FROM habit_logs ORDER BY logged_at ASC"
    };
    let mut stmt = conn.prepare(sql).map_err(db_err)?;
    let map_row = |row: &rusqlite::Row| {
        Ok(HabitLogRecord {
            id: row.get(0)?,
            habit_id: row.get(1)?,
            logged_at: row.get(2)?,
            value: row.get(3)?,
        })
    };
    let rows = if let Some(since) = since {
        stmt.query_map(params![since], map_row).map_err(db_err)?
    } else {
        stmt.query_map([], map_row).map_err(db_err)?
    };
    rows.collect::<Result<Vec<_>, _>>().map_err(db_err)
}

/// Toggles a habit's completion for a given civil date: logs it if not
/// already logged that day, removes the log if it was (so a mis-tap is
/// never permanently "punished" — Section 6 of the brief explicitly
/// asks that the habit tracker stay encouraging, not guilt-inducing).
/// Returns whether the day is now logged.
#[tauri::command]
pub fn toggle_habit_log(state: State<AppState>, habit_id: String, date: String) -> Result<bool, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let existing: Option<i64> = conn
        .query_row(
            "SELECT id FROM habit_logs WHERE habit_id = ?1 AND logged_at = ?2",
            params![habit_id, date],
            |row| row.get(0),
        )
        .ok();
    match existing {
        Some(id) => {
            conn.execute("DELETE FROM habit_logs WHERE id = ?1", params![id])
                .map_err(db_err)?;
            Ok(false)
        }
        None => {
            conn.execute(
                "INSERT INTO habit_logs (habit_id, logged_at, value) VALUES (?1, ?2, 1)",
                params![habit_id, date],
            )
            .map_err(db_err)?;
            Ok(true)
        }
    }
}
