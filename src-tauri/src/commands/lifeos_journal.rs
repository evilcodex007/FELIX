use crate::lifeos_types::JournalEntryRecord;
use crate::state::AppState;
use rusqlite::params;
use tauri::State;

fn db_err<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

#[tauri::command]
pub fn list_journal_entries(state: State<AppState>) -> Result<Vec<JournalEntryRecord>, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let mut stmt = conn
        .prepare(
            "SELECT id, entry_date, title, mood, content, tags, favorite, created_at, updated_at
             FROM journal_entries ORDER BY entry_date DESC",
        )
        .map_err(db_err)?;
    let rows = stmt
        .query_map([], |row| {
            Ok(JournalEntryRecord {
                id: row.get(0)?,
                entry_date: row.get(1)?,
                title: row.get(2)?,
                mood: row.get(3)?,
                content: row.get(4)?,
                tags: row.get(5)?,
                favorite: row.get::<_, i64>(6)? != 0,
                created_at: row.get(7)?,
                updated_at: row.get(8)?,
            })
        })
        .map_err(db_err)?;
    rows.collect::<Result<Vec<_>, _>>().map_err(db_err)
}

#[tauri::command]
pub fn save_journal_entry(state: State<AppState>, entry: JournalEntryRecord) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute(
        "INSERT INTO journal_entries (id, entry_date, title, mood, content, tags, favorite, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, datetime('now'), datetime('now'))
         ON CONFLICT (id) DO UPDATE SET
            entry_date = excluded.entry_date,
            title = excluded.title,
            mood = excluded.mood,
            content = excluded.content,
            tags = excluded.tags,
            favorite = excluded.favorite,
            updated_at = datetime('now')",
        params![entry.id, entry.entry_date, entry.title, entry.mood, entry.content, entry.tags, entry.favorite as i64],
    )
    .map_err(db_err)?;
    Ok(())
}

#[tauri::command]
pub fn delete_journal_entry(state: State<AppState>, id: String) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute("DELETE FROM journal_entries WHERE id = ?1", params![id])
        .map_err(db_err)?;
    Ok(())
}
