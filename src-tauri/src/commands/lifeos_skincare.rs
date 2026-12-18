use crate::lifeos_types::{RoutineCompletionRecord, SkincareRoutineRecord, SkincareStepRecord};
use crate::state::AppState;
use rusqlite::params;
use std::collections::HashMap;
use tauri::State;

fn db_err<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

#[tauri::command]
pub fn list_skincare_routines(state: State<AppState>) -> Result<Vec<SkincareRoutineRecord>, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;

    let mut steps_by_routine: HashMap<String, Vec<SkincareStepRecord>> = HashMap::new();
    {
        let mut stmt = conn
            .prepare("SELECT id, routine_id, label, product_name, sort_order FROM skincare_steps ORDER BY sort_order ASC")
            .map_err(db_err)?;
        let rows = stmt
            .query_map([], |row| {
                Ok(SkincareStepRecord {
                    id: row.get(0)?,
                    routine_id: row.get(1)?,
                    label: row.get(2)?,
                    product_name: row.get(3)?,
                    sort_order: row.get(4)?,
                })
            })
            .map_err(db_err)?;
        for row in rows {
            let step = row.map_err(db_err)?;
            steps_by_routine.entry(step.routine_id.clone()).or_default().push(step);
        }
    }

    let mut stmt = conn
        .prepare("SELECT id, name, time_of_day, archived, sort_order FROM skincare_routines ORDER BY sort_order ASC")
        .map_err(db_err)?;
    let rows = stmt
        .query_map([], |row| {
            Ok(SkincareRoutineRecord {
                id: row.get(0)?,
                name: row.get(1)?,
                time_of_day: row.get(2)?,
                archived: row.get::<_, i64>(3)? != 0,
                sort_order: row.get(4)?,
                steps: Vec::new(),
            })
        })
        .map_err(db_err)?;

    let mut routines = rows.collect::<Result<Vec<_>, _>>().map_err(db_err)?;
    for routine in &mut routines {
        if let Some(steps) = steps_by_routine.remove(&routine.id) {
            routine.steps = steps;
        }
    }
    Ok(routines)
}

#[tauri::command]
pub fn save_skincare_routine(state: State<AppState>, routine: SkincareRoutineRecord) -> Result<(), String> {
    let mut conn = state.db.conn.lock().map_err(db_err)?;
    let tx = conn.transaction().map_err(db_err)?;
    tx.execute(
        "INSERT INTO skincare_routines (id, name, time_of_day, steps, archived, sort_order)
         VALUES (?1, ?2, ?3, '[]', ?4, ?5)
         ON CONFLICT (id) DO UPDATE SET
            name = excluded.name,
            time_of_day = excluded.time_of_day,
            archived = excluded.archived,
            sort_order = excluded.sort_order",
        params![routine.id, routine.name, routine.time_of_day, routine.archived as i64, routine.sort_order],
    )
    .map_err(db_err)?;

    tx.execute("DELETE FROM skincare_steps WHERE routine_id = ?1", params![routine.id])
        .map_err(db_err)?;
    for step in &routine.steps {
        tx.execute(
            "INSERT INTO skincare_steps (id, routine_id, label, product_name, sort_order) VALUES (?1, ?2, ?3, ?4, ?5)",
            params![step.id, routine.id, step.label, step.product_name, step.sort_order],
        )
        .map_err(db_err)?;
    }
    tx.commit().map_err(db_err)?;
    Ok(())
}

#[tauri::command]
pub fn delete_skincare_routine(state: State<AppState>, id: String) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute("DELETE FROM skincare_routines WHERE id = ?1", params![id])
        .map_err(db_err)?;
    Ok(())
}

#[tauri::command]
pub fn list_routine_completions(
    state: State<AppState>,
    routine_id: String,
    since: Option<String>,
) -> Result<Vec<RoutineCompletionRecord>, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let sql = if since.is_some() {
        "SELECT id, routine_id, completed_date, completed_step_ids, notes FROM routine_completions
         WHERE routine_id = ?1 AND completed_date >= ?2 ORDER BY completed_date DESC"
    } else {
        "SELECT id, routine_id, completed_date, completed_step_ids, notes FROM routine_completions
         WHERE routine_id = ?1 ORDER BY completed_date DESC LIMIT 200"
    };
    let mut stmt = conn.prepare(sql).map_err(db_err)?;
    let map_row = |row: &rusqlite::Row| {
        Ok(RoutineCompletionRecord {
            id: row.get(0)?,
            routine_id: row.get(1)?,
            completed_date: row.get(2)?,
            completed_step_ids: row.get(3)?,
            notes: row.get(4)?,
        })
    };
    let rows = if let Some(since) = since {
        stmt.query_map(params![routine_id, since], map_row).map_err(db_err)?
    } else {
        stmt.query_map(params![routine_id], map_row).map_err(db_err)?
    };
    rows.collect::<Result<Vec<_>, _>>().map_err(db_err)
}

#[tauri::command]
pub fn save_routine_completion(
    state: State<AppState>,
    routine_id: String,
    completed_date: String,
    completed_step_ids: String,
    notes: Option<String>,
) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute(
        "INSERT INTO routine_completions (id, routine_id, completed_date, completed_step_ids, notes)
         VALUES (?1, ?2, ?3, ?4, ?5)
         ON CONFLICT (routine_id, completed_date) DO UPDATE SET
            completed_step_ids = excluded.completed_step_ids,
            notes = excluded.notes",
        params![uuid::Uuid::new_v4().to_string(), routine_id, completed_date, completed_step_ids, notes],
    )
    .map_err(db_err)?;
    Ok(())
}
