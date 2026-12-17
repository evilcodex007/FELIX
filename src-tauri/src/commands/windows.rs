use crate::state::AppState;
use crate::types::PersistedWindowState;
use tauri::State;

#[tauri::command]
pub fn get_window_states(state: State<AppState>) -> Result<Vec<PersistedWindowState>, String> {
    let conn = state.db.conn.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT instance_id, app_id, x, y, width, height, minimized, maximized
             FROM window_states WHERE is_open = 1 ORDER BY updated_at ASC",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map([], |row| {
            Ok(PersistedWindowState {
                instance_id: row.get(0)?,
                app_id: row.get(1)?,
                x: row.get(2)?,
                y: row.get(3)?,
                width: row.get(4)?,
                height: row.get(5)?,
                minimized: row.get::<_, i64>(6)? != 0,
                maximized: row.get::<_, i64>(7)? != 0,
            })
        })
        .map_err(|e| e.to_string())?;

    rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn save_window_state(
    state: State<AppState>,
    window_state: PersistedWindowState,
) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO window_states
            (instance_id, app_id, x, y, width, height, minimized, maximized, is_open, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 1, datetime('now'))
         ON CONFLICT (instance_id) DO UPDATE SET
            app_id = excluded.app_id,
            x = excluded.x,
            y = excluded.y,
            width = excluded.width,
            height = excluded.height,
            minimized = excluded.minimized,
            maximized = excluded.maximized,
            is_open = 1,
            updated_at = excluded.updated_at",
        rusqlite::params![
            window_state.instance_id,
            window_state.app_id,
            window_state.x,
            window_state.y,
            window_state.width,
            window_state.height,
            window_state.minimized as i64,
            window_state.maximized as i64,
        ],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

/// Marks a window's row as closed instead of deleting it, so its last
/// known rect survives to seed the next time that app is opened.
#[tauri::command]
pub fn close_window_state(state: State<AppState>, instance_id: String) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE window_states SET is_open = 0, updated_at = datetime('now') WHERE instance_id = ?1",
        [instance_id],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

/// Returns, per app, the most recently closed rect — one row per
/// `app_id` — so reopening an app can restore its last position/size
/// instead of always re-cascading a fresh one.
#[tauri::command]
pub fn get_closed_window_rects(state: State<AppState>) -> Result<Vec<PersistedWindowState>, String> {
    let conn = state.db.conn.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT ws.instance_id, ws.app_id, ws.x, ws.y, ws.width, ws.height,
                    ws.minimized, ws.maximized
             FROM window_states ws
             INNER JOIN (
                 SELECT app_id, MAX(updated_at) AS max_updated
                 FROM window_states WHERE is_open = 0 GROUP BY app_id
             ) latest ON ws.app_id = latest.app_id AND ws.updated_at = latest.max_updated
             WHERE ws.is_open = 0",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map([], |row| {
            Ok(PersistedWindowState {
                instance_id: row.get(0)?,
                app_id: row.get(1)?,
                x: row.get(2)?,
                y: row.get(3)?,
                width: row.get(4)?,
                height: row.get(5)?,
                minimized: row.get::<_, i64>(6)? != 0,
                maximized: row.get::<_, i64>(7)? != 0,
            })
        })
        .map_err(|e| e.to_string())?;

    rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
}
