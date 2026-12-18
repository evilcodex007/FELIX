use crate::lifeos_types::{SubtaskRecord, TaskRecord};
use crate::state::AppState;
use rusqlite::params;
use std::collections::HashMap;
use tauri::State;

fn db_err<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

#[tauri::command]
pub fn list_tasks(state: State<AppState>) -> Result<Vec<TaskRecord>, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;

    let mut subtasks_by_task: HashMap<String, Vec<SubtaskRecord>> = HashMap::new();
    {
        let mut stmt = conn
            .prepare("SELECT id, task_id, title, completed, sort_order FROM subtasks ORDER BY sort_order ASC")
            .map_err(db_err)?;
        let rows = stmt
            .query_map([], |row| {
                Ok(SubtaskRecord {
                    id: row.get(0)?,
                    task_id: row.get(1)?,
                    title: row.get(2)?,
                    completed: row.get::<_, i64>(3)? != 0,
                    sort_order: row.get(4)?,
                })
            })
            .map_err(db_err)?;
        for row in rows {
            let sub = row.map_err(db_err)?;
            subtasks_by_task.entry(sub.task_id.clone()).or_default().push(sub);
        }
    }

    let mut stmt = conn
        .prepare(
            "SELECT id, title, description, due_date, due_time, priority, category, completed,
                    completed_at, notes, recurring_rule, reminder_minutes_before, sort_order,
                    created_at, updated_at
             FROM tasks ORDER BY sort_order ASC, created_at DESC",
        )
        .map_err(db_err)?;
    let rows = stmt
        .query_map([], |row| {
            Ok(TaskRecord {
                id: row.get(0)?,
                title: row.get(1)?,
                description: row.get(2)?,
                due_date: row.get(3)?,
                due_time: row.get(4)?,
                priority: row.get(5)?,
                category: row.get(6)?,
                completed: row.get::<_, i64>(7)? != 0,
                completed_at: row.get(8)?,
                notes: row.get(9)?,
                recurring_rule: row.get(10)?,
                reminder_minutes_before: row.get(11)?,
                sort_order: row.get(12)?,
                created_at: row.get(13)?,
                updated_at: row.get(14)?,
                subtasks: Vec::new(),
            })
        })
        .map_err(db_err)?;

    let mut tasks = rows.collect::<Result<Vec<_>, _>>().map_err(db_err)?;
    for task in &mut tasks {
        if let Some(subs) = subtasks_by_task.remove(&task.id) {
            task.subtasks = subs;
        }
    }
    Ok(tasks)
}

#[tauri::command]
pub fn save_task(state: State<AppState>, task: TaskRecord) -> Result<(), String> {
    let mut conn = state.db.conn.lock().map_err(db_err)?;
    let tx = conn.transaction().map_err(db_err)?;
    tx.execute(
        "INSERT INTO tasks (id, title, description, due_date, due_time, priority, category,
            completed, completed_at, notes, recurring_rule, reminder_minutes_before, sort_order,
            created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, datetime('now'), datetime('now'))
         ON CONFLICT (id) DO UPDATE SET
            title = excluded.title,
            description = excluded.description,
            due_date = excluded.due_date,
            due_time = excluded.due_time,
            priority = excluded.priority,
            category = excluded.category,
            completed = excluded.completed,
            completed_at = excluded.completed_at,
            notes = excluded.notes,
            recurring_rule = excluded.recurring_rule,
            reminder_minutes_before = excluded.reminder_minutes_before,
            sort_order = excluded.sort_order,
            updated_at = datetime('now')",
        params![
            task.id,
            task.title,
            task.description,
            task.due_date,
            task.due_time,
            task.priority,
            task.category,
            task.completed as i64,
            task.completed_at,
            task.notes,
            task.recurring_rule,
            task.reminder_minutes_before,
            task.sort_order,
        ],
    )
    .map_err(db_err)?;

    tx.execute("DELETE FROM subtasks WHERE task_id = ?1", params![task.id])
        .map_err(db_err)?;
    for sub in &task.subtasks {
        tx.execute(
            "INSERT INTO subtasks (id, task_id, title, completed, sort_order) VALUES (?1, ?2, ?3, ?4, ?5)",
            params![sub.id, task.id, sub.title, sub.completed as i64, sub.sort_order],
        )
        .map_err(db_err)?;
    }
    tx.commit().map_err(db_err)?;
    Ok(())
}

#[tauri::command]
pub fn delete_task(state: State<AppState>, id: String) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute("DELETE FROM tasks WHERE id = ?1", params![id])
        .map_err(db_err)?;
    Ok(())
}
