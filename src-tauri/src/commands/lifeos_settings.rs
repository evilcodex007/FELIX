use crate::lifeos_types::LifeOsSettings;
use crate::state::AppState;
use rusqlite::params;
use tauri::State;

fn db_err<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

#[tauri::command]
pub fn get_lifeos_settings(state: State<AppState>) -> Result<LifeOsSettings, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.query_row(
        "SELECT timezone, water_daily_target_ml, water_serving_sizes, water_reminder_enabled,
                water_reminder_interval_minutes, exercise_weekly_goal_minutes, exercise_reminder_enabled,
                quiet_hours_start, quiet_hours_end, quiet_hours_enabled, pomodoro_focus_minutes,
                pomodoro_short_break_minutes, pomodoro_long_break_minutes, pomodoro_sessions_before_long_break,
                dashboard_widget_order, dashboard_widget_visibility, journal_ai_context_enabled
         FROM lifeos_settings WHERE id = 1",
        [],
        |row| {
            Ok(LifeOsSettings {
                timezone: row.get(0)?,
                water_daily_target_ml: row.get(1)?,
                water_serving_sizes: row.get(2)?,
                water_reminder_enabled: row.get::<_, i64>(3)? != 0,
                water_reminder_interval_minutes: row.get(4)?,
                exercise_weekly_goal_minutes: row.get(5)?,
                exercise_reminder_enabled: row.get::<_, i64>(6)? != 0,
                quiet_hours_start: row.get(7)?,
                quiet_hours_end: row.get(8)?,
                quiet_hours_enabled: row.get::<_, i64>(9)? != 0,
                pomodoro_focus_minutes: row.get(10)?,
                pomodoro_short_break_minutes: row.get(11)?,
                pomodoro_long_break_minutes: row.get(12)?,
                pomodoro_sessions_before_long_break: row.get(13)?,
                dashboard_widget_order: row.get(14)?,
                dashboard_widget_visibility: row.get(15)?,
                journal_ai_context_enabled: row.get::<_, i64>(16)? != 0,
            })
        },
    )
    .map_err(db_err)
}

#[tauri::command]
pub fn save_lifeos_settings(state: State<AppState>, settings: LifeOsSettings) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute(
        "UPDATE lifeos_settings SET
            timezone = ?1, water_daily_target_ml = ?2, water_serving_sizes = ?3,
            water_reminder_enabled = ?4, water_reminder_interval_minutes = ?5,
            exercise_weekly_goal_minutes = ?6, exercise_reminder_enabled = ?7,
            quiet_hours_start = ?8, quiet_hours_end = ?9, quiet_hours_enabled = ?10,
            pomodoro_focus_minutes = ?11, pomodoro_short_break_minutes = ?12,
            pomodoro_long_break_minutes = ?13, pomodoro_sessions_before_long_break = ?14,
            dashboard_widget_order = ?15, dashboard_widget_visibility = ?16,
            journal_ai_context_enabled = ?17, updated_at = datetime('now')
         WHERE id = 1",
        params![
            settings.timezone,
            settings.water_daily_target_ml,
            settings.water_serving_sizes,
            settings.water_reminder_enabled as i64,
            settings.water_reminder_interval_minutes,
            settings.exercise_weekly_goal_minutes,
            settings.exercise_reminder_enabled as i64,
            settings.quiet_hours_start,
            settings.quiet_hours_end,
            settings.quiet_hours_enabled as i64,
            settings.pomodoro_focus_minutes,
            settings.pomodoro_short_break_minutes,
            settings.pomodoro_long_break_minutes,
            settings.pomodoro_sessions_before_long_break,
            settings.dashboard_widget_order,
            settings.dashboard_widget_visibility,
            settings.journal_ai_context_enabled as i64,
        ],
    )
    .map_err(db_err)?;
    Ok(())
}
