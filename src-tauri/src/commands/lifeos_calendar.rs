use crate::lifeos_types::{CalendarEventRecord, CalendarOccurrence};
use crate::recurrence::RecurrenceRule;
use crate::state::AppState;
use chrono::NaiveDateTime;
use rusqlite::params;
use tauri::State;

fn db_err<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

fn row_to_event(row: &rusqlite::Row) -> rusqlite::Result<CalendarEventRecord> {
    Ok(CalendarEventRecord {
        id: row.get(0)?,
        title: row.get(1)?,
        description: row.get(2)?,
        start_at: row.get(3)?,
        end_at: row.get(4)?,
        all_day: row.get::<_, i64>(5)? != 0,
        category: row.get(6)?,
        color: row.get(7)?,
        location: row.get(8)?,
        timezone: row.get(9)?,
        recurring_rule: row.get(10)?,
        reminder_minutes_before: row.get(11)?,
        created_at: row.get(12)?,
    })
}

const SELECT_COLUMNS: &str = "id, title, description, start_at, end_at, all_day, category, color,
    location, timezone, recurring_rule, reminder_minutes_before, created_at";

#[tauri::command]
pub fn list_calendar_events(state: State<AppState>) -> Result<Vec<CalendarEventRecord>, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let sql = format!("SELECT {SELECT_COLUMNS} FROM calendar_events ORDER BY start_at ASC");
    let mut stmt = conn.prepare(&sql).map_err(db_err)?;
    let rows = stmt.query_map([], row_to_event).map_err(db_err)?;
    rows.collect::<Result<Vec<_>, _>>().map_err(db_err)
}

/// Expands every event (recurring or not) into concrete occurrences that
/// fall within `[range_start, range_end]` (both ISO-ish
/// `YYYY-MM-DDTHH:MM:SS` naive-local strings). Recurring events are
/// expanded on the fly from their stored rule — occurrences are never
/// materialized as separate rows, so there is no risk of generating
/// duplicate events on repeated calls.
#[tauri::command]
pub fn list_calendar_occurrences(
    state: State<AppState>,
    range_start: String,
    range_end: String,
) -> Result<Vec<CalendarOccurrence>, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let sql = format!("SELECT {SELECT_COLUMNS} FROM calendar_events");
    let mut stmt = conn.prepare(&sql).map_err(db_err)?;
    let events = stmt
        .query_map([], row_to_event)
        .map_err(db_err)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(db_err)?;

    let parse = |s: &str| -> Option<NaiveDateTime> {
        NaiveDateTime::parse_from_str(s, "%Y-%m-%dT%H:%M:%S")
            .or_else(|_| NaiveDateTime::parse_from_str(s, "%Y-%m-%dT%H:%M"))
            .ok()
    };
    let range_start_dt = parse(&range_start).ok_or("invalid range_start")?;
    let range_end_dt = parse(&range_end).ok_or("invalid range_end")?;

    let mut occurrences = Vec::new();
    for event in events {
        let Some(start) = parse(&event.start_at) else { continue };
        let duration = event
            .end_at
            .as_deref()
            .and_then(parse)
            .map(|end| end - start);

        match event.recurring_rule.as_deref().and_then(RecurrenceRule::parse) {
            None => {
                if start >= range_start_dt && start <= range_end_dt {
                    occurrences.push(CalendarOccurrence {
                        occurrence_start: event.start_at.clone(),
                        occurrence_end: event.end_at.clone(),
                        is_recurring_instance: false,
                        event,
                    });
                }
            }
            Some(rule) => {
                let starts = crate::recurrence::expand_in_range(
                    &rule,
                    start,
                    range_start_dt,
                    range_end_dt,
                );
                for occ_start in starts {
                    let occ_end = duration.map(|d| occ_start + d);
                    occurrences.push(CalendarOccurrence {
                        occurrence_start: occ_start.format("%Y-%m-%dT%H:%M:%S").to_string(),
                        occurrence_end: occ_end.map(|d| d.format("%Y-%m-%dT%H:%M:%S").to_string()),
                        is_recurring_instance: occ_start != start,
                        event: event.clone(),
                    });
                }
            }
        }
    }

    occurrences.sort_by(|a, b| a.occurrence_start.cmp(&b.occurrence_start));
    Ok(occurrences)
}

#[tauri::command]
pub fn save_calendar_event(state: State<AppState>, event: CalendarEventRecord) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute(
        "INSERT INTO calendar_events (id, title, description, start_at, end_at, all_day, category,
            color, location, timezone, recurring_rule, reminder_minutes_before, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, datetime('now'), datetime('now'))
         ON CONFLICT (id) DO UPDATE SET
            title = excluded.title,
            description = excluded.description,
            start_at = excluded.start_at,
            end_at = excluded.end_at,
            all_day = excluded.all_day,
            category = excluded.category,
            color = excluded.color,
            location = excluded.location,
            timezone = excluded.timezone,
            recurring_rule = excluded.recurring_rule,
            reminder_minutes_before = excluded.reminder_minutes_before,
            updated_at = datetime('now')",
        params![
            event.id,
            event.title,
            event.description,
            event.start_at,
            event.end_at,
            event.all_day as i64,
            event.category,
            event.color,
            event.location,
            event.timezone,
            event.recurring_rule,
            event.reminder_minutes_before,
        ],
    )
    .map_err(db_err)?;
    Ok(())
}

#[tauri::command]
pub fn delete_calendar_event(state: State<AppState>, id: String) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute("DELETE FROM calendar_events WHERE id = ?1", params![id])
        .map_err(db_err)?;
    Ok(())
}
