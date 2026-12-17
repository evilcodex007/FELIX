use crate::state::AppState;
use crate::types::AppSettings;
use std::sync::atomic::Ordering;
use tauri::State;

fn load_settings_inner(state: &AppState) -> Result<AppSettings, String> {
    let conn = state.db.conn.lock().map_err(|e| e.to_string())?;
    let data: Option<String> = conn
        .query_row("SELECT data FROM settings WHERE id = 1", [], |row| row.get(0))
        .ok();

    match data {
        Some(json) => serde_json::from_str(&json).map_err(|e| e.to_string()),
        None => Ok(AppSettings::default()),
    }
}

fn save_settings_inner(state: &AppState, settings: &AppSettings) -> Result<(), String> {
    let json = serde_json::to_string(settings).map_err(|e| e.to_string())?;
    let conn = state.db.conn.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO settings (id, data, updated_at) VALUES (1, ?1, datetime('now'))
         ON CONFLICT (id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at",
        [json],
    )
    .map_err(|e| e.to_string())?;
    state
        .close_to_tray
        .store(settings.close_to_tray, Ordering::Relaxed);
    Ok(())
}

#[tauri::command]
pub fn get_settings(state: State<AppState>) -> Result<AppSettings, String> {
    load_settings_inner(&state)
}

#[tauri::command]
pub fn save_settings(state: State<AppState>, settings: AppSettings) -> Result<(), String> {
    save_settings_inner(&state, &settings)
}

#[tauri::command]
pub fn set_active_theme(state: State<AppState>, theme_id: String) -> Result<(), String> {
    let mut settings = load_settings_inner(&state)?;
    settings.active_theme = theme_id;
    save_settings_inner(&state, &settings)
}

#[tauri::command]
pub fn set_close_to_tray(state: State<AppState>, enabled: bool) -> Result<(), String> {
    let mut settings = load_settings_inner(&state)?;
    settings.close_to_tray = enabled;
    save_settings_inner(&state, &settings)
}
