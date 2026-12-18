use crate::lifeos_types::{WaterLogRecord, WorkoutLogRecord};
use crate::state::AppState;
use rusqlite::params;
use tauri::State;

fn db_err<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

#[tauri::command]
pub fn list_water_logs(state: State<AppState>, since: Option<String>) -> Result<Vec<WaterLogRecord>, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let sql = if since.is_some() {
        "SELECT id, amount_ml, logged_at FROM water_logs WHERE logged_at >= ?1 ORDER BY logged_at DESC"
    } else {
        "SELECT id, amount_ml, logged_at FROM water_logs ORDER BY logged_at DESC LIMIT 500"
    };
    let mut stmt = conn.prepare(sql).map_err(db_err)?;
    let map_row = |row: &rusqlite::Row| {
        Ok(WaterLogRecord { id: row.get(0)?, amount_ml: row.get(1)?, logged_at: row.get(2)? })
    };
    let rows = if let Some(since) = since {
        stmt.query_map(params![since], map_row).map_err(db_err)?
    } else {
        stmt.query_map([], map_row).map_err(db_err)?
    };
    rows.collect::<Result<Vec<_>, _>>().map_err(db_err)
}

#[tauri::command]
pub fn add_water_log(state: State<AppState>, amount_ml: i64) -> Result<WaterLogRecord, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute(
        "INSERT INTO water_logs (amount_ml, logged_at) VALUES (?1, datetime('now'))",
        params![amount_ml],
    )
    .map_err(db_err)?;
    let id = conn.last_insert_rowid();
    let logged_at: String = conn
        .query_row("SELECT logged_at FROM water_logs WHERE id = ?1", params![id], |r| r.get(0))
        .map_err(db_err)?;
    Ok(WaterLogRecord { id, amount_ml, logged_at })
}

#[tauri::command]
pub fn delete_water_log(state: State<AppState>, id: i64) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute("DELETE FROM water_logs WHERE id = ?1", params![id])
        .map_err(db_err)?;
    Ok(())
}

#[tauri::command]
pub fn list_workout_logs(state: State<AppState>, since: Option<String>) -> Result<Vec<WorkoutLogRecord>, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let sql = if since.is_some() {
        "SELECT id, routine_name, category, duration_minutes, notes, logged_at FROM workout_logs WHERE logged_at >= ?1 ORDER BY logged_at DESC"
    } else {
        "SELECT id, routine_name, category, duration_minutes, notes, logged_at FROM workout_logs ORDER BY logged_at DESC LIMIT 200"
    };
    let mut stmt = conn.prepare(sql).map_err(db_err)?;
    let map_row = |row: &rusqlite::Row| {
        Ok(WorkoutLogRecord {
            id: row.get(0)?,
            routine_name: row.get(1)?,
            category: row.get(2)?,
            duration_minutes: row.get(3)?,
            notes: row.get(4)?,
            logged_at: row.get(5)?,
        })
    };
    let rows = if let Some(since) = since {
        stmt.query_map(params![since], map_row).map_err(db_err)?
    } else {
        stmt.query_map([], map_row).map_err(db_err)?
    };
    rows.collect::<Result<Vec<_>, _>>().map_err(db_err)
}

#[tauri::command]
pub fn add_workout_log(
    state: State<AppState>,
    routine_name: String,
    category: String,
    duration_minutes: Option<i64>,
    notes: Option<String>,
) -> Result<WorkoutLogRecord, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute(
        "INSERT INTO workout_logs (routine_name, category, duration_minutes, notes, logged_at)
         VALUES (?1, ?2, ?3, ?4, datetime('now'))",
        params![routine_name, category, duration_minutes, notes],
    )
    .map_err(db_err)?;
    let id = conn.last_insert_rowid();
    let logged_at: String = conn
        .query_row("SELECT logged_at FROM workout_logs WHERE id = ?1", params![id], |r| r.get(0))
        .map_err(db_err)?;
    Ok(WorkoutLogRecord { id, routine_name, category, duration_minutes, notes, logged_at })
}

#[tauri::command]
pub fn delete_workout_log(state: State<AppState>, id: i64) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute("DELETE FROM workout_logs WHERE id = ?1", params![id])
        .map_err(db_err)?;
    Ok(())
}
