use crate::lifeos_types::ProductivitySummary;
use crate::state::AppState;
use rusqlite::params;
use tauri::State;

fn db_err<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

/// Aggregates real, database-backed activity over `[range_start,
/// range_end]` (inclusive `YYYY-MM-DD` dates). Every value is computed
/// with `COALESCE(..., 0)` so an empty range produces honest zeros
/// rather than an error — Section 14 of the brief explicitly asks that
/// missing data be handled gracefully rather than fabricated.
#[tauri::command]
pub fn get_productivity_summary(
    state: State<AppState>,
    range_start: String,
    range_end: String,
) -> Result<ProductivitySummary, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;

    let tasks_completed: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM tasks WHERE completed = 1 AND completed_at IS NOT NULL
             AND date(completed_at) BETWEEN ?1 AND ?2",
            params![range_start, range_end],
            |r| r.get(0),
        )
        .unwrap_or(0);

    let tasks_created: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM tasks WHERE date(created_at) BETWEEN ?1 AND ?2",
            params![range_start, range_end],
            |r| r.get(0),
        )
        .unwrap_or(0);

    // Habit completion rate: distinct (habit, day) logged versus the
    // number of active (non-archived, non-paused) habits times the
    // number of days in range — a simple, honest approximation that
    // does not try to re-derive each habit's exact flexible schedule.
    let days: i64 = conn
        .query_row(
            "SELECT CAST(julianday(?2) - julianday(?1) AS INTEGER) + 1",
            params![range_start, range_end],
            |r| r.get(0),
        )
        .unwrap_or(1)
        .max(1);
    let active_habits: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM habits WHERE archived = 0 AND paused = 0",
            [],
            |r| r.get(0),
        )
        .unwrap_or(0);
    let habit_logs_in_range: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM habit_logs WHERE date(logged_at) BETWEEN ?1 AND ?2",
            params![range_start, range_end],
            |r| r.get(0),
        )
        .unwrap_or(0);
    let habit_completion_rate = if active_habits > 0 {
        (habit_logs_in_range as f64 / (active_habits as f64 * days as f64)).min(1.0)
    } else {
        0.0
    };

    let water_avg_ml: f64 = conn
        .query_row(
            "SELECT COALESCE(AVG(daily_total), 0) FROM (
                SELECT date(logged_at) AS d, SUM(amount_ml) AS daily_total
                FROM water_logs WHERE date(logged_at) BETWEEN ?1 AND ?2
                GROUP BY date(logged_at)
             )",
            params![range_start, range_end],
            |r| r.get(0),
        )
        .unwrap_or(0.0);

    let water_target_ml: i64 = conn
        .query_row("SELECT water_daily_target_ml FROM lifeos_settings WHERE id = 1", [], |r| r.get(0))
        .unwrap_or(2000);

    let exercise_total_minutes: i64 = conn
        .query_row(
            "SELECT COALESCE(SUM(duration_minutes), 0) FROM workout_logs WHERE date(logged_at) BETWEEN ?1 AND ?2",
            params![range_start, range_end],
            |r| r.get(0),
        )
        .unwrap_or(0);

    let study_total_minutes: i64 = conn
        .query_row(
            "SELECT COALESCE(SUM(duration_minutes), 0) FROM study_sessions WHERE date(started_at) BETWEEN ?1 AND ?2",
            params![range_start, range_end],
            |r| r.get(0),
        )
        .unwrap_or(0);

    let journal_entries: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM journal_entries WHERE entry_date BETWEEN ?1 AND ?2",
            params![range_start, range_end],
            |r| r.get(0),
        )
        .unwrap_or(0);

    let routines_total: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM skincare_routines WHERE archived = 0",
            [],
            |r| r.get(0),
        )
        .unwrap_or(0);
    let routine_completions_in_range: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM routine_completions WHERE completed_date BETWEEN ?1 AND ?2",
            params![range_start, range_end],
            |r| r.get(0),
        )
        .unwrap_or(0);
    let skincare_completion_rate = if routines_total > 0 {
        (routine_completions_in_range as f64 / (routines_total as f64 * days as f64)).min(1.0)
    } else {
        0.0
    };

    Ok(ProductivitySummary {
        range_start,
        range_end,
        tasks_completed,
        tasks_created,
        habit_completion_rate,
        water_avg_ml,
        water_target_ml,
        exercise_total_minutes,
        study_total_minutes,
        journal_entries,
        skincare_completion_rate,
    })
}
