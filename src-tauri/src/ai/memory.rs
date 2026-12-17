//! Long-term memory, kept deliberately separate from conversation history
//! (`ai_conversations`/`ai_messages`). A memory is a small, durable fact
//! about the user that's worth having in context *every* relevant
//! conversation, not just the one it came from.
//!
//! Retrieval: if a memory has a stored embedding (see `embeddings.rs` —
//! computed opportunistically when the active provider supports it, kept
//! as a JSON float array in `ai_memories.embedding`), relevance is cosine
//! similarity against the current message's embedding. Memories without
//! one (no embedding provider configured, or it failed) fall back to a
//! keyword-overlap score. This means retrieval always works, with better
//! results once a real embedding-capable provider (currently: any
//! OpenAI-compatible one) is configured — the project's network sandbox
//! can't itself verify live embedding calls, documented in
//! docs/FELIX_AI.md.

use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MemoryRecord {
    pub id: String,
    pub category: String,
    pub content: String,
    pub source: Option<String>,
    pub user_approved: bool,
    pub created_at: String,
    pub last_accessed_at: Option<String>,
    pub confidence: f64,
    pub pinned: bool,
    pub sensitive: bool,
}

pub const MEMORY_CATEGORIES: &[&str] = &[
    "personal_preferences",
    "communication_preferences",
    "academic_context",
    "active_projects",
    "creative_interests",
    "productivity_preferences",
    "frequently_used_tools",
    "ongoing_goals",
    "approved_personal_facts",
    "explicitly_saved",
];

/// Categories that always require explicit user consent before anything
/// is stored in them, regardless of how the memory was proposed (from a
/// conversation, or added manually) — the spec's "require explicit
/// consent for sensitive memory categories" rule.
pub fn category_is_sensitive(category: &str) -> bool {
    matches!(category, "approved_personal_facts")
}

fn row_to_record(row: &rusqlite::Row) -> rusqlite::Result<MemoryRecord> {
    Ok(MemoryRecord {
        id: row.get(0)?,
        category: row.get(1)?,
        content: row.get(2)?,
        source: row.get(3)?,
        user_approved: row.get::<_, i64>(4)? != 0,
        created_at: row.get(5)?,
        last_accessed_at: row.get(6)?,
        confidence: row.get(7)?,
        pinned: row.get::<_, i64>(8)? != 0,
        sensitive: row.get::<_, i64>(9)? != 0,
    })
}

const SELECT_COLUMNS: &str = "id, category, content, source, user_approved, created_at, \
     last_accessed_at, confidence, pinned, sensitive";

pub fn list_memories(conn: &Connection, category: Option<&str>) -> rusqlite::Result<Vec<MemoryRecord>> {
    let sql = format!(
        "SELECT {SELECT_COLUMNS} FROM ai_memories {} ORDER BY pinned DESC, created_at DESC",
        if category.is_some() { "WHERE category = ?1" } else { "" }
    );
    let mut stmt = conn.prepare(&sql)?;
    let rows = if let Some(cat) = category {
        stmt.query_map(params![cat], row_to_record)?
            .collect::<Result<Vec<_>, _>>()?
    } else {
        stmt.query_map([], row_to_record)?
            .collect::<Result<Vec<_>, _>>()?
    };
    Ok(rows)
}

pub fn search_memories(conn: &Connection, query: &str) -> rusqlite::Result<Vec<MemoryRecord>> {
    let pattern = format!("%{}%", query.replace('%', ""));
    let mut stmt = conn.prepare(&format!(
        "SELECT {SELECT_COLUMNS} FROM ai_memories WHERE content LIKE ?1 ORDER BY created_at DESC"
    ))?;
    let rows = stmt
        .query_map(params![pattern], row_to_record)?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(rows)
}

pub fn create_memory(
    conn: &Connection,
    category: &str,
    content: &str,
    source: Option<&str>,
    user_approved: bool,
) -> rusqlite::Result<MemoryRecord> {
    let id = uuid::Uuid::new_v4().to_string();
    let sensitive = category_is_sensitive(category);
    conn.execute(
        "INSERT INTO ai_memories (id, category, content, source, user_approved, sensitive) \
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        params![id, category, content, source, user_approved as i64, sensitive as i64],
    )?;
    conn.query_row(
        &format!("SELECT {SELECT_COLUMNS} FROM ai_memories WHERE id = ?1"),
        params![id],
        row_to_record,
    )
}

pub fn update_memory(
    conn: &Connection,
    id: &str,
    content: Option<&str>,
    pinned: Option<bool>,
    user_approved: Option<bool>,
) -> rusqlite::Result<()> {
    if let Some(c) = content {
        conn.execute("UPDATE ai_memories SET content = ?1 WHERE id = ?2", params![c, id])?;
    }
    if let Some(p) = pinned {
        conn.execute(
            "UPDATE ai_memories SET pinned = ?1 WHERE id = ?2",
            params![p as i64, id],
        )?;
    }
    if let Some(a) = user_approved {
        conn.execute(
            "UPDATE ai_memories SET user_approved = ?1 WHERE id = ?2",
            params![a as i64, id],
        )?;
    }
    Ok(())
}

pub fn delete_memory(conn: &Connection, id: &str) -> rusqlite::Result<()> {
    conn.execute("DELETE FROM ai_memories WHERE id = ?1", params![id])?;
    Ok(())
}

pub fn delete_category(conn: &Connection, category: &str) -> rusqlite::Result<usize> {
    conn.execute("DELETE FROM ai_memories WHERE category = ?1", params![category])
}

fn touch_last_accessed(conn: &Connection, id: &str) {
    let _ = conn.execute(
        "UPDATE ai_memories SET last_accessed_at = datetime('now') WHERE id = ?1",
        params![id],
    );
}

fn tokenize(s: &str) -> Vec<String> {
    s.to_lowercase()
        .split(|c: char| !c.is_alphanumeric())
        .filter(|w| w.len() > 2)
        .map(|w| w.to_string())
        .collect()
}

fn keyword_score(query_tokens: &[String], content: &str) -> f64 {
    let content_tokens = tokenize(content);
    if content_tokens.is_empty() || query_tokens.is_empty() {
        return 0.0;
    }
    let matches = query_tokens
        .iter()
        .filter(|qt| content_tokens.contains(qt))
        .count();
    matches as f64 / query_tokens.len() as f64
}

fn cosine_similarity(a: &[f32], b: &[f32]) -> f64 {
    if a.len() != b.len() || a.is_empty() {
        return 0.0;
    }
    let dot: f32 = a.iter().zip(b).map(|(x, y)| x * y).sum();
    let norm_a: f32 = a.iter().map(|x| x * x).sum::<f32>().sqrt();
    let norm_b: f32 = b.iter().map(|x| x * x).sum::<f32>().sqrt();
    if norm_a == 0.0 || norm_b == 0.0 {
        return 0.0;
    }
    (dot / (norm_a * norm_b)) as f64
}

/// Returns up to `limit` memories relevant to `query`, approved ones
/// only (never injects an un-approved or sensitive-but-unapproved memory
/// into a cloud request), most relevant first. `query_embedding` is used
/// for any memory that has a stored embedding; others fall back to
/// keyword overlap — both contribute to the same ranked list.
pub fn retrieve_relevant(
    conn: &Connection,
    query: &str,
    query_embedding: Option<&[f32]>,
    limit: usize,
) -> rusqlite::Result<Vec<MemoryRecord>> {
    let mut stmt = conn.prepare(&format!(
        "SELECT {SELECT_COLUMNS}, embedding FROM ai_memories WHERE user_approved = 1"
    ))?;
    let query_tokens = tokenize(query);

    let mut scored: Vec<(f64, MemoryRecord)> = stmt
        .query_map([], |row| {
            let record = row_to_record(row)?;
            let embedding_json: Option<String> = row.get(10)?;
            Ok((record, embedding_json))
        })?
        .filter_map(|r| r.ok())
        .map(|(record, embedding_json)| {
            let score = match (query_embedding, embedding_json) {
                (Some(q), Some(json)) => {
                    if let Ok(vec) = serde_json::from_str::<Vec<f32>>(&json) {
                        cosine_similarity(q, &vec)
                    } else {
                        keyword_score(&query_tokens, &record.content)
                    }
                }
                _ => keyword_score(&query_tokens, &record.content),
            };
            (score, record)
        })
        // The relevance threshold is checked on the *raw* similarity/keyword
        // score, before any boost — otherwise a high-confidence or pinned
        // memory with zero actual overlap with the query could still pass
        // (a boost should break ties among relevant memories, never make an
        // irrelevant one relevant).
        .filter(|(score, _)| *score > 0.05)
        .map(|(score, record)| {
            let boosted = score + (record.confidence * 0.1) + if record.pinned { 0.15 } else { 0.0 };
            (boosted, record)
        })
        .collect();

    scored.sort_by(|a, b| b.0.partial_cmp(&a.0).unwrap_or(std::cmp::Ordering::Equal));
    let top: Vec<MemoryRecord> = scored.into_iter().take(limit).map(|(_, r)| r).collect();
    for m in &top {
        touch_last_accessed(conn, &m.id);
    }
    Ok(top)
}

pub fn set_embedding(conn: &Connection, id: &str, embedding: &[f32]) -> rusqlite::Result<()> {
    let json = serde_json::to_string(embedding).unwrap_or_default();
    conn.execute(
        "UPDATE ai_memories SET embedding = ?1 WHERE id = ?2",
        params![json, id],
    )?;
    Ok(())
}

/// Formats retrieved memories as the block injected into the system
/// prompt — kept short and attributed, never the raw DB rows.
pub fn format_memories_block(memories: &[MemoryRecord]) -> String {
    if memories.is_empty() {
        return String::new();
    }
    let lines: Vec<String> = memories.iter().map(|m| format!("- {}", m.content)).collect();
    format!(
        "What you remember about the user (only use this if relevant — don't recite it back):\n{}",
        lines.join("\n")
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use rusqlite::Connection;

    fn test_conn() -> Connection {
        let mut conn = Connection::open_in_memory().unwrap();
        crate::db::run_migrations(&mut conn).unwrap();
        conn
    }

    #[test]
    fn unapproved_memories_are_never_retrieved() {
        let conn = test_conn();
        create_memory(&conn, "personal_preferences", "Loves hiking on weekends", None, false).unwrap();
        let results = retrieve_relevant(&conn, "hiking", None, 5).unwrap();
        assert!(results.is_empty(), "an unapproved memory must never be injected into context");
    }

    #[test]
    fn approved_memory_is_retrieved_by_keyword_overlap() {
        let conn = test_conn();
        create_memory(&conn, "personal_preferences", "Loves hiking on weekends", None, true).unwrap();
        create_memory(&conn, "academic_context", "Studying for a chemistry exam", None, true).unwrap();
        let results = retrieve_relevant(&conn, "hiking trails", None, 5).unwrap();
        assert_eq!(results.len(), 1);
        assert!(results[0].content.contains("hiking"));
    }

    #[test]
    fn pinned_memories_get_a_ranking_boost() {
        let conn = test_conn();
        let a = create_memory(&conn, "personal_preferences", "hiking hiking hiking", None, true).unwrap();
        let b = create_memory(&conn, "personal_preferences", "hiking", None, true).unwrap();
        update_memory(&conn, &b.id, None, Some(true), None).unwrap();
        let results = retrieve_relevant(&conn, "hiking", None, 5).unwrap();
        // `b` is pinned, so it should outrank `a` despite a weaker keyword match.
        assert_eq!(results[0].id, b.id);
        assert_eq!(results[1].id, a.id);
    }

    #[test]
    fn approved_personal_facts_are_flagged_sensitive() {
        assert!(category_is_sensitive("approved_personal_facts"));
        assert!(!category_is_sensitive("personal_preferences"));
    }

    #[test]
    fn cosine_similarity_of_identical_vectors_is_one() {
        let v = vec![1.0_f32, 2.0, 3.0];
        assert!((cosine_similarity(&v, &v) - 1.0).abs() < 1e-6);
    }

    #[test]
    fn cosine_similarity_handles_mismatched_lengths() {
        assert_eq!(cosine_similarity(&[1.0], &[1.0, 2.0]), 0.0);
    }

    #[test]
    fn format_memories_block_is_empty_for_no_memories() {
        assert_eq!(format_memories_block(&[]), "");
    }
}
