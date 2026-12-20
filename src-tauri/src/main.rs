// Prevents an additional console window from appearing on Windows in release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod ai;
mod book_types;
mod commands;
mod db;
mod lifeos_types;
mod music_types;
mod recurrence;
mod reminder_scheduler;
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
        .plugin(tauri_plugin_dialog::init())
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

            reminder_scheduler::spawn(app.handle().clone());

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
            commands::lifeos_tasks::list_tasks,
            commands::lifeos_tasks::save_task,
            commands::lifeos_tasks::delete_task,
            commands::lifeos_calendar::list_calendar_events,
            commands::lifeos_calendar::list_calendar_occurrences,
            commands::lifeos_calendar::save_calendar_event,
            commands::lifeos_calendar::delete_calendar_event,
            commands::lifeos_habits::list_habits,
            commands::lifeos_habits::save_habit,
            commands::lifeos_habits::delete_habit,
            commands::lifeos_habits::list_habit_logs,
            commands::lifeos_habits::toggle_habit_log,
            commands::lifeos_wellness::list_water_logs,
            commands::lifeos_wellness::add_water_log,
            commands::lifeos_wellness::delete_water_log,
            commands::lifeos_wellness::list_workout_logs,
            commands::lifeos_wellness::add_workout_log,
            commands::lifeos_wellness::delete_workout_log,
            commands::lifeos_skincare::list_skincare_routines,
            commands::lifeos_skincare::save_skincare_routine,
            commands::lifeos_skincare::delete_skincare_routine,
            commands::lifeos_skincare::list_routine_completions,
            commands::lifeos_skincare::save_routine_completion,
            commands::lifeos_study::list_study_subjects,
            commands::lifeos_study::save_study_subject,
            commands::lifeos_study::delete_study_subject,
            commands::lifeos_study::list_assignments,
            commands::lifeos_study::save_assignment,
            commands::lifeos_study::delete_assignment,
            commands::lifeos_study::list_study_sessions,
            commands::lifeos_study::add_study_session,
            commands::lifeos_reminders::list_reminders,
            commands::lifeos_reminders::save_reminder,
            commands::lifeos_reminders::delete_reminder,
            commands::lifeos_reminders::snooze_reminder,
            commands::lifeos_reminders::list_notifications,
            commands::lifeos_reminders::mark_notification_read,
            commands::lifeos_reminders::dismiss_notification,
            commands::lifeos_reminders::mark_all_notifications_read,
            commands::lifeos_journal::list_journal_entries,
            commands::lifeos_journal::save_journal_entry,
            commands::lifeos_journal::delete_journal_entry,
            commands::lifeos_goals::list_goals,
            commands::lifeos_goals::save_goal,
            commands::lifeos_goals::delete_goal,
            commands::lifeos_settings::get_lifeos_settings,
            commands::lifeos_settings::save_lifeos_settings,
            commands::lifeos_analytics::get_productivity_summary,
            commands::books::list_books,
            commands::books::get_book,
            commands::books::save_book,
            commands::books::delete_book,
            commands::books::set_book_status,
            commands::books::set_book_favorite,
            commands::books::import_book_files,
            commands::books::check_missing_files,
            commands::books::read_book_file,
            commands::books::save_book_progress,
            commands::books::list_shelves,
            commands::books::save_shelf,
            commands::books::delete_shelf,
            commands::books::set_shelf_membership,
            commands::books::list_bookmarks,
            commands::books::add_bookmark,
            commands::books::delete_bookmark,
            commands::books::list_annotations,
            commands::books::save_annotation,
            commands::books::delete_annotation,
            commands::books::list_reading_sessions,
            commands::books::start_reading_session,
            commands::books::end_reading_session,
            commands::books::log_manual_reading_session,
            commands::books::delete_reading_session,
            commands::books::list_reading_goals,
            commands::books::save_reading_goal,
            commands::books::delete_reading_goal,
            commands::books::list_book_journal_entries,
            commands::books::save_book_journal_entry,
            commands::books::delete_book_journal_entry,
            commands::books::set_book_tags,
            commands::books::get_reading_stats,
            commands::books::search_book_metadata,
            commands::books::add_discovered_book,
            commands::music::list_tracks,
            commands::music::delete_track,
            commands::music::set_track_favorite,
            commands::music::record_track_played,
            commands::music::import_tracks,
            commands::music::list_playlists,
            commands::music::save_playlist,
            commands::music::delete_playlist,
            commands::music::set_playlist_tracks,
        ])
        .run(tauri::generate_context!())
        .expect("error while running the FELIX application");
}
