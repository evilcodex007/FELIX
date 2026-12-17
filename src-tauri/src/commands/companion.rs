use tauri::{AppHandle, Manager};

/// Phase 2 fix: the Settings "Show Felix on the desktop" toggle previously
/// only wrote to `AppSettings.companionEnabled` in SQLite — it never
/// actually showed/hid the real companion OS window. These commands do.
#[tauri::command]
pub fn set_companion_visible(app: AppHandle, visible: bool) -> Result<(), String> {
    if let Some(companion) = app.get_webview_window("companion") {
        if visible {
            companion.show().map_err(|e| e.to_string())?;
        } else {
            companion.hide().map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

#[tauri::command]
pub fn get_companion_visible(app: AppHandle) -> Result<bool, String> {
    match app.get_webview_window("companion") {
        Some(companion) => companion.is_visible().map_err(|e| e.to_string()),
        None => Ok(false),
    }
}
