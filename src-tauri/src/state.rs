use crate::db::Database;
use std::sync::atomic::AtomicBool;

/// Shared application state, managed by Tauri and injected into every
/// `#[tauri::command]` via `tauri::State<AppState>`.
pub struct AppState {
    pub db: Database,
    /// Mirrors AppSettings.close_to_tray, kept in memory so the
    /// window-close event handler (which has no async access to the
    /// frontend) can decide hide-vs-quit without a DB round trip on every
    /// close click.
    pub close_to_tray: AtomicBool,
}
