use crate::lifeos_types::ProductivityGoalRecord;
use crate::state::AppState;
use rusqlite::params;
use tauri::State;

fn db_err<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

#[tauri::command]
pub fn list_goals(state: State<AppState>, kind: Option<String>) -> Result<Vec<ProductivityGoalRecord>, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let sql = if kind.is_some() {
        "SELECT id, title, kind, target_value, current_value, unit, due_date, color, created_at
         FROM productivity_goals WHERE kind = ?1 ORDER BY created_at ASC"
    } else {
        "SELECT id, title, kind, target_value, current_value, unit, due_date, color, created_at
         FROM productivity_goals ORDER BY created_at ASC"
    };
    let mut stmt = conn.prepare(sql).map_err(db_err)?;
    let map_row = |row: &rusqlite::Row| {
        Ok(ProductivityGoalRecord {
            id: row.get(0)?,
            title: row.get(1)?,
            kind: row.get(2)?,
            target_value: row.get(3)?,
            current_value: row.get(4)?,
            unit: row.get(5)?,
            due_date: row.get(6)?,
            color: row.get(7)?,
            created_at: row.get(8)?,
        })
    };
    let rows = if let Some(kind) = kind {
        stmt.query_map(params![kind], map_row).map_err(db_err)?
    } else {
        stmt.query_map([], map_row).map_err(db_err)?
    };
    rows.collect::<Result<Vec<_>, _>>().map_err(db_err)
}

#[tauri::command]
pub fn save_goal(state: State<AppState>, goal: ProductivityGoalRecord) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute(
        "INSERT INTO productivity_goals (id, title, kind, target_value, current_value, unit, due_date, color, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, datetime('now'), datetime('now'))
         ON CONFLICT (id) DO UPDATE SET
            title = excluded.title, kind = excluded.kind, target_value = excluded.target_value,
            current_value = excluded.current_value, unit = excluded.unit, due_date = excluded.due_date,
            color = excluded.color, updated_at = datetime('now')",
        params![goal.id, goal.title, goal.kind, goal.target_value, goal.current_value, goal.unit, goal.due_date, goal.color],
    )
    .map_err(db_err)?;
    Ok(())
}

#[tauri::command]
pub fn delete_goal(state: State<AppState>, id: String) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute("DELETE FROM productivity_goals WHERE id = ?1", params![id])
        .map_err(db_err)?;
    Ok(())
}
