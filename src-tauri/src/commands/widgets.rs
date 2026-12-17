use crate::state::AppState;
use crate::types::WidgetRecord;
use tauri::State;

#[tauri::command]
pub fn get_widgets(state: State<AppState>) -> Result<Vec<WidgetRecord>, String> {
    let conn = state.db.conn.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT id, widget_type, x, y, width, height, config, visible
             FROM widgets WHERE visible = 1 ORDER BY updated_at ASC",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map([], |row| {
            Ok(WidgetRecord {
                id: row.get(0)?,
                widget_type: row.get(1)?,
                x: row.get(2)?,
                y: row.get(3)?,
                width: row.get(4)?,
                height: row.get(5)?,
                config: row.get(6)?,
                visible: row.get::<_, i64>(7)? != 0,
            })
        })
        .map_err(|e| e.to_string())?;

    rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn save_widget(state: State<AppState>, widget: WidgetRecord) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO widgets (id, widget_type, x, y, width, height, config, visible, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, datetime('now'))
         ON CONFLICT (id) DO UPDATE SET
            widget_type = excluded.widget_type,
            x = excluded.x,
            y = excluded.y,
            width = excluded.width,
            height = excluded.height,
            config = excluded.config,
            visible = excluded.visible,
            updated_at = excluded.updated_at",
        rusqlite::params![
            widget.id,
            widget.widget_type,
            widget.x,
            widget.y,
            widget.width,
            widget.height,
            widget.config,
            widget.visible as i64,
        ],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn delete_widget(state: State<AppState>, id: String) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM widgets WHERE id = ?1", [id])
        .map_err(|e| e.to_string())?;
    Ok(())
}
