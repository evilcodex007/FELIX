use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ConversationRecord {
    pub id: String,
    pub title: String,
    pub persona_id: Option<String>,
    pub pinned: bool,
    pub archived: bool,
    pub personality_profile_id: Option<String>,
    pub summary: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MessageRecord {
    pub id: String,
    pub conversation_id: String,
    pub role: String,
    pub content: String,
    pub status: String,
    pub error_message: Option<String>,
    pub provider_id: Option<String>,
    pub model: Option<String>,
    pub created_at: String,
}

const CONV_COLUMNS: &str =
    "id, title, persona_id, pinned, archived, personality_profile_id, summary, created_at, updated_at";
const MSG_COLUMNS: &str =
    "id, conversation_id, role, content, status, error_message, provider_id, model, created_at";

fn row_to_conversation(row: &rusqlite::Row) -> rusqlite::Result<ConversationRecord> {
    Ok(ConversationRecord {
        id: row.get(0)?,
        title: row.get(1)?,
        persona_id: row.get(2)?,
        pinned: row.get::<_, i64>(3)? != 0,
        archived: row.get::<_, i64>(4)? != 0,
        personality_profile_id: row.get(5)?,
        summary: row.get(6)?,
        created_at: row.get(7)?,
        updated_at: row.get(8)?,
    })
}

fn row_to_message(row: &rusqlite::Row) -> rusqlite::Result<MessageRecord> {
    Ok(MessageRecord {
        id: row.get(0)?,
        conversation_id: row.get(1)?,
        role: row.get(2)?,
        content: row.get(3)?,
        status: row.get(4)?,
        error_message: row.get(5)?,
        provider_id: row.get(6)?,
        model: row.get(7)?,
        created_at: row.get(8)?,
    })
}

pub fn list_conversations(conn: &Connection, include_archived: bool) -> rusqlite::Result<Vec<ConversationRecord>> {
    let sql = format!(
        "SELECT {CONV_COLUMNS} FROM ai_conversations {} ORDER BY pinned DESC, updated_at DESC",
        if include_archived { "" } else { "WHERE archived = 0" }
    );
    let mut stmt = conn.prepare(&sql)?;
    let rows = stmt.query_map([], row_to_conversation)?.collect::<Result<Vec<_>, _>>()?;
    Ok(rows)
}

const CONV_COLUMNS_QUALIFIED: &str = "c.id, c.title, c.persona_id, c.pinned, c.archived, \
     c.personality_profile_id, c.summary, c.created_at, c.updated_at";

pub fn search_conversations(conn: &Connection, query: &str) -> rusqlite::Result<Vec<ConversationRecord>> {
    let pattern = format!("%{}%", query.replace('%', ""));
    let mut stmt = conn.prepare(&format!(
        "SELECT DISTINCT {CONV_COLUMNS_QUALIFIED} FROM ai_conversations c \
         LEFT JOIN ai_messages m ON m.conversation_id = c.id \
         WHERE c.title LIKE ?1 OR m.content LIKE ?1 \
         ORDER BY c.updated_at DESC"
    ))?;
    let rows = stmt.query_map(params![pattern], row_to_conversation)?.collect::<Result<Vec<_>, _>>()?;
    Ok(rows)
}

pub fn create_conversation(conn: &Connection, title: &str) -> rusqlite::Result<ConversationRecord> {
    let id = uuid::Uuid::new_v4().to_string();
    conn.execute(
        "INSERT INTO ai_conversations (id, title) VALUES (?1, ?2)",
        params![id, title],
    )?;
    get_conversation(conn, &id)?.ok_or(rusqlite::Error::QueryReturnedNoRows)
}

pub fn get_conversation(conn: &Connection, id: &str) -> rusqlite::Result<Option<ConversationRecord>> {
    conn.query_row(
        &format!("SELECT {CONV_COLUMNS} FROM ai_conversations WHERE id = ?1"),
        params![id],
        row_to_conversation,
    )
    .optional()
}

pub fn rename_conversation(conn: &Connection, id: &str, title: &str) -> rusqlite::Result<()> {
    conn.execute(
        "UPDATE ai_conversations SET title = ?1, updated_at = datetime('now') WHERE id = ?2",
        params![title, id],
    )?;
    Ok(())
}

pub fn set_pinned(conn: &Connection, id: &str, pinned: bool) -> rusqlite::Result<()> {
    conn.execute(
        "UPDATE ai_conversations SET pinned = ?1 WHERE id = ?2",
        params![pinned as i64, id],
    )?;
    Ok(())
}

pub fn set_archived(conn: &Connection, id: &str, archived: bool) -> rusqlite::Result<()> {
    conn.execute(
        "UPDATE ai_conversations SET archived = ?1 WHERE id = ?2",
        params![archived as i64, id],
    )?;
    Ok(())
}

pub fn delete_conversation(conn: &Connection, id: &str) -> rusqlite::Result<()> {
    conn.execute("DELETE FROM ai_conversations WHERE id = ?1", params![id])?;
    Ok(())
}

pub fn set_summary(conn: &Connection, id: &str, summary: &str) -> rusqlite::Result<()> {
    conn.execute(
        "UPDATE ai_conversations SET summary = ?1 WHERE id = ?2",
        params![summary, id],
    )?;
    Ok(())
}

pub fn touch_conversation(conn: &Connection, id: &str) -> rusqlite::Result<()> {
    conn.execute(
        "UPDATE ai_conversations SET updated_at = datetime('now') WHERE id = ?1",
        params![id],
    )?;
    Ok(())
}

pub fn list_messages(conn: &Connection, conversation_id: &str) -> rusqlite::Result<Vec<MessageRecord>> {
    let mut stmt = conn.prepare(&format!(
        "SELECT {MSG_COLUMNS} FROM ai_messages WHERE conversation_id = ?1 ORDER BY created_at ASC"
    ))?;
    let rows = stmt
        .query_map(params![conversation_id], row_to_message)?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(rows)
}

/// The most recent `limit` messages, for building a bounded context
/// window rather than sending the whole history on every turn.
pub fn recent_messages(conn: &Connection, conversation_id: &str, limit: usize) -> rusqlite::Result<Vec<MessageRecord>> {
    let mut stmt = conn.prepare(&format!(
        "SELECT {MSG_COLUMNS} FROM (
            SELECT * FROM ai_messages WHERE conversation_id = ?1 AND status != 'cancelled'
            ORDER BY created_at DESC LIMIT ?2
        ) ORDER BY created_at ASC"
    ))?;
    let rows = stmt
        .query_map(params![conversation_id, limit as i64], row_to_message)?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(rows)
}

pub fn count_messages(conn: &Connection, conversation_id: &str) -> rusqlite::Result<i64> {
    conn.query_row(
        "SELECT COUNT(*) FROM ai_messages WHERE conversation_id = ?1",
        params![conversation_id],
        |r| r.get(0),
    )
}

pub fn insert_message(
    conn: &Connection,
    conversation_id: &str,
    role: &str,
    content: &str,
    status: &str,
    provider_id: Option<&str>,
    model: Option<&str>,
) -> rusqlite::Result<MessageRecord> {
    let id = uuid::Uuid::new_v4().to_string();
    conn.execute(
        "INSERT INTO ai_messages (id, conversation_id, role, content, status, provider_id, model) \
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        params![id, conversation_id, role, content, status, provider_id, model],
    )?;
    touch_conversation(conn, conversation_id)?;
    conn.query_row(
        &format!("SELECT {MSG_COLUMNS} FROM ai_messages WHERE id = ?1"),
        params![id],
        row_to_message,
    )
}

pub fn update_message_content(conn: &Connection, id: &str, content: &str) -> rusqlite::Result<()> {
    conn.execute(
        "UPDATE ai_messages SET content = ?1 WHERE id = ?2",
        params![content, id],
    )?;
    Ok(())
}

pub fn set_message_status(
    conn: &Connection,
    id: &str,
    status: &str,
    error_message: Option<&str>,
) -> rusqlite::Result<()> {
    conn.execute(
        "UPDATE ai_messages SET status = ?1, error_message = ?2 WHERE id = ?3",
        params![status, error_message, id],
    )?;
    Ok(())
}

pub fn delete_message(conn: &Connection, id: &str) -> rusqlite::Result<()> {
    conn.execute("DELETE FROM ai_messages WHERE id = ?1", params![id])?;
    Ok(())
}
