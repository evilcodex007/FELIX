use crate::lifeos_types::{AssignmentRecord, StudySessionRecord, StudySubjectRecord, StudyTopicRecord};
use crate::state::AppState;
use rusqlite::params;
use std::collections::HashMap;
use tauri::State;

fn db_err<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

#[tauri::command]
pub fn list_study_subjects(state: State<AppState>) -> Result<Vec<StudySubjectRecord>, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;

    let mut topics_by_subject: HashMap<String, Vec<StudyTopicRecord>> = HashMap::new();
    {
        let mut stmt = conn
            .prepare("SELECT id, subject_id, title, completed, sort_order FROM study_topics ORDER BY sort_order ASC")
            .map_err(db_err)?;
        let rows = stmt
            .query_map([], |row| {
                Ok(StudyTopicRecord {
                    id: row.get(0)?,
                    subject_id: row.get(1)?,
                    title: row.get(2)?,
                    completed: row.get::<_, i64>(3)? != 0,
                    sort_order: row.get(4)?,
                })
            })
            .map_err(db_err)?;
        for row in rows {
            let topic = row.map_err(db_err)?;
            topics_by_subject.entry(topic.subject_id.clone()).or_default().push(topic);
        }
    }

    let mut stmt = conn
        .prepare("SELECT id, name, color, exam_date, archived, sort_order FROM study_subjects ORDER BY sort_order ASC")
        .map_err(db_err)?;
    let rows = stmt
        .query_map([], |row| {
            Ok(StudySubjectRecord {
                id: row.get(0)?,
                name: row.get(1)?,
                color: row.get(2)?,
                exam_date: row.get(3)?,
                archived: row.get::<_, i64>(4)? != 0,
                sort_order: row.get(5)?,
                topics: Vec::new(),
            })
        })
        .map_err(db_err)?;

    let mut subjects = rows.collect::<Result<Vec<_>, _>>().map_err(db_err)?;
    for subject in &mut subjects {
        if let Some(topics) = topics_by_subject.remove(&subject.id) {
            subject.topics = topics;
        }
    }
    Ok(subjects)
}

#[tauri::command]
pub fn save_study_subject(state: State<AppState>, subject: StudySubjectRecord) -> Result<(), String> {
    let mut conn = state.db.conn.lock().map_err(db_err)?;
    let tx = conn.transaction().map_err(db_err)?;
    tx.execute(
        "INSERT INTO study_subjects (id, name, color, exam_date, archived, sort_order)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)
         ON CONFLICT (id) DO UPDATE SET
            name = excluded.name, color = excluded.color, exam_date = excluded.exam_date,
            archived = excluded.archived, sort_order = excluded.sort_order",
        params![subject.id, subject.name, subject.color, subject.exam_date, subject.archived as i64, subject.sort_order],
    )
    .map_err(db_err)?;

    tx.execute("DELETE FROM study_topics WHERE subject_id = ?1", params![subject.id])
        .map_err(db_err)?;
    for topic in &subject.topics {
        tx.execute(
            "INSERT INTO study_topics (id, subject_id, title, completed, sort_order) VALUES (?1, ?2, ?3, ?4, ?5)",
            params![topic.id, subject.id, topic.title, topic.completed as i64, topic.sort_order],
        )
        .map_err(db_err)?;
    }
    tx.commit().map_err(db_err)?;
    Ok(())
}

#[tauri::command]
pub fn delete_study_subject(state: State<AppState>, id: String) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute("DELETE FROM study_subjects WHERE id = ?1", params![id])
        .map_err(db_err)?;
    Ok(())
}

#[tauri::command]
pub fn list_assignments(state: State<AppState>) -> Result<Vec<AssignmentRecord>, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let mut stmt = conn
        .prepare("SELECT id, subject_id, title, description, due_date, status, created_at FROM assignments ORDER BY due_date ASC")
        .map_err(db_err)?;
    let rows = stmt
        .query_map([], |row| {
            Ok(AssignmentRecord {
                id: row.get(0)?,
                subject_id: row.get(1)?,
                title: row.get(2)?,
                description: row.get(3)?,
                due_date: row.get(4)?,
                status: row.get(5)?,
                created_at: row.get(6)?,
            })
        })
        .map_err(db_err)?;
    rows.collect::<Result<Vec<_>, _>>().map_err(db_err)
}

#[tauri::command]
pub fn save_assignment(state: State<AppState>, assignment: AssignmentRecord) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute(
        "INSERT INTO assignments (id, subject_id, title, description, due_date, status, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, datetime('now'), datetime('now'))
         ON CONFLICT (id) DO UPDATE SET
            subject_id = excluded.subject_id, title = excluded.title, description = excluded.description,
            due_date = excluded.due_date, status = excluded.status, updated_at = datetime('now')",
        params![assignment.id, assignment.subject_id, assignment.title, assignment.description, assignment.due_date, assignment.status],
    )
    .map_err(db_err)?;
    Ok(())
}

#[tauri::command]
pub fn delete_assignment(state: State<AppState>, id: String) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute("DELETE FROM assignments WHERE id = ?1", params![id])
        .map_err(db_err)?;
    Ok(())
}

#[tauri::command]
pub fn list_study_sessions(state: State<AppState>, since: Option<String>) -> Result<Vec<StudySessionRecord>, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let sql = if since.is_some() {
        "SELECT id, subject_id, topic_id, session_type, started_at, duration_minutes, notes
         FROM study_sessions WHERE started_at >= ?1 ORDER BY started_at DESC"
    } else {
        "SELECT id, subject_id, topic_id, session_type, started_at, duration_minutes, notes
         FROM study_sessions ORDER BY started_at DESC LIMIT 200"
    };
    let mut stmt = conn.prepare(sql).map_err(db_err)?;
    let map_row = |row: &rusqlite::Row| {
        Ok(StudySessionRecord {
            id: row.get(0)?,
            subject_id: row.get(1)?,
            topic_id: row.get(2)?,
            session_type: row.get(3)?,
            started_at: row.get(4)?,
            duration_minutes: row.get(5)?,
            notes: row.get(6)?,
        })
    };
    let rows = if let Some(since) = since {
        stmt.query_map(params![since], map_row).map_err(db_err)?
    } else {
        stmt.query_map([], map_row).map_err(db_err)?
    };
    rows.collect::<Result<Vec<_>, _>>().map_err(db_err)
}

#[tauri::command]
pub fn add_study_session(
    state: State<AppState>,
    subject_id: Option<String>,
    topic_id: Option<String>,
    session_type: String,
    duration_minutes: i64,
    notes: Option<String>,
) -> Result<StudySessionRecord, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let id = uuid::Uuid::new_v4().to_string();
    conn.execute(
        "INSERT INTO study_sessions (id, subject_id, topic_id, session_type, started_at, duration_minutes, notes)
         VALUES (?1, ?2, ?3, ?4, datetime('now'), ?5, ?6)",
        params![id, subject_id, topic_id, session_type, duration_minutes, notes],
    )
    .map_err(db_err)?;
    let started_at: String = conn
        .query_row("SELECT started_at FROM study_sessions WHERE id = ?1", params![id], |r| r.get(0))
        .map_err(db_err)?;
    Ok(StudySessionRecord { id, subject_id, topic_id, session_type, started_at, duration_minutes, notes })
}
