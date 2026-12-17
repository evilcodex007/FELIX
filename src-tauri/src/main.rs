// Prevents an additional console window from appearing on Windows in release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod ai;
mod commands;
mod db;
mod state;
mod tray;
mod types;

use db::Database;
use state::AppState;
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{Manager, WindowEvent};
use tauri_plugin_autostart::MacosLauncher;

fn main() {
    tauri::Builder::default()
        // Must be the first plugin registered: prevents a second FELIX
        // process from starting and instead focuses the existing window
        // (spec section 22: "Avoid creating duplicate application instances").
        .plugin(tauri_plugin_single_instance::init(|app, _argv, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            None,
        ))
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .plugin(tauri_plugin_notification::init())
        .setup(|app| {
            let app_data_dir = app.path().app_data_dir()?;
            let database = Database::init(&app_data_dir)?;

            // Seed close_to_tray from whatever was last persisted (or the
            // default) so the very first window-close in a session already
            // respects the user's saved preference.
            let (close_to_tray, companion_enabled) = {
                let conn = database.conn.lock().unwrap();
                let data: Option<String> = conn
                    .query_row("SELECT data FROM settings WHERE id = 1", [], |row| row.get(0))
                    .ok();
                let settings =
                    data.and_then(|json| serde_json::from_str::<types::AppSettings>(&json).ok());
                (
                    settings.as_ref().map(|s| s.close_to_tray).unwrap_or(true),
                    settings.as_ref().map(|s| s.companion_enabled).unwrap_or(true),
                )
            };

            let ai_runtime = ai::AiRuntime::new(&app_data_dir);

            app.manage(AppState {
                db: database,
                close_to_tray: AtomicBool::new(close_to_tray),
                ai: ai_runtime,
            });

            tray::build_tray(app.handle())?;

            // Place the companion in the bottom-right corner of whichever
            // monitor the main window opened on, with a small margin —
            // tauri.conf.json can't know screen size at config time.
            if let (Some(companion), Some(main)) = (
                app.get_webview_window("companion"),
                app.get_webview_window("main"),
            ) {
                if let Ok(Some(monitor)) = main.current_monitor() {
                    let screen = monitor.size();
                    let scale = monitor.scale_factor();
                    let logical_w = screen.width as f64 / scale;
                    let logical_h = screen.height as f64 / scale;
                    let companion_w = 180.0;
                    let companion_h = 220.0;
                    let margin = 24.0;
                    let _ = companion.set_position(tauri::LogicalPosition::new(
                        logical_w - companion_w - margin,
                        logical_h - companion_h - margin - 90.0, // clear the dock
                    ));
                }
                if !companion_enabled {
                    let _ = companion.hide();
                }
            }

            Ok(())
        })
        .on_window_event(|window, event| {
            if window.label() != "main" {
                return;
            }
            if let WindowEvent::CloseRequested { api, .. } = event {
                let state = window.state::<AppState>();
                if state.close_to_tray.load(Ordering::Relaxed) {
                    api.prevent_close();
                    let _ = window.hide();
                }
                // else: allow the default close behavior (quits the app).
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::settings::get_settings,
            commands::settings::save_settings,
            commands::settings::set_active_theme,
            commands::settings::set_close_to_tray,
            commands::companion::set_companion_visible,
            commands::companion::get_companion_visible,
            commands::windows::get_window_states,
            commands::windows::save_window_state,
            commands::windows::close_window_state,
            commands::windows::get_closed_window_rects,
            commands::widgets::get_widgets,
            commands::widgets::save_widget,
            commands::widgets::delete_widget,
            commands::system::get_app_version,
            commands::system::get_db_info,
            commands::system::minimize_to_tray,
            commands::ai::get_provider_configs,
            commands::ai::save_provider_config,
            commands::ai::delete_provider_config,
            commands::ai::set_active_provider,
            commands::ai::test_provider_connection,
            commands::ai::get_personality_profiles,
            commands::ai::get_style_presets,
            commands::ai::save_personality_profile,
            commands::ai::set_active_personality,
            commands::ai::delete_personality_profile,
            commands::ai::list_ai_conversations,
            commands::ai::search_ai_conversations,
            commands::ai::create_ai_conversation,
            commands::ai::rename_ai_conversation,
            commands::ai::set_ai_conversation_pinned,
            commands::ai::set_ai_conversation_archived,
            commands::ai::delete_ai_conversation,
            commands::ai::list_ai_messages,
            commands::ai::delete_ai_message,
            commands::ai::get_tool_permissions,
            commands::ai::set_tool_permission,
            commands::ai::get_tool_catalog,
            commands::ai::confirm_tool_execution,
            commands::ai::report_tool_action_result,
            commands::ai::list_ai_memories,
            commands::ai::search_ai_memories,
            commands::ai::get_memory_categories,
            commands::ai::create_ai_memory,
            commands::ai::update_ai_memory,
            commands::ai::delete_ai_memory,
            commands::ai::delete_ai_memory_category,
            commands::ai::get_voice_preferences,
            commands::ai::save_voice_preferences,
            commands::ai::cancel_ai_message,
            commands::ai::send_ai_message,
        ])
        .run(tauri::generate_context!())
        .expect("error while running the FELIX application");
}
