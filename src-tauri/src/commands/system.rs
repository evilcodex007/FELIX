use crate::state::AppState;
use serde::Serialize;
use tauri::{Manager, State};

#[tauri::command]
pub fn get_app_version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DbInfo {
    path: String,
    schema_version: i64,
}

#[tauri::command]
pub fn get_db_info(state: State<AppState>) -> DbInfo {
    DbInfo {
        path: state.db.path.to_string_lossy().to_string(),
        schema_version: state.db.schema_version(),
    }
}

#[tauri::command]
pub fn minimize_to_tray(app: tauri::AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("main") {
        window.hide().map_err(|e| e.to_string())?;
    }
    Ok(())
}
