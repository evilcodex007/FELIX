//! Shared serde types for the Phase 5 Books ecosystem. Mirrors the
//! precedent set by `lifeos_types.rs`: one file the frontend's
//! `src/services/books.ts` checks field names against.

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BookFileRecord {
    pub file_path: String,
    pub original_name: String,
    pub file_hash: String,
    pub file_size_bytes: i64,
    pub format: String,
    pub cover_path: Option<String>,
    pub missing: bool,
    pub imported_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BookProgressRecord {
    pub current_page: i64,
    pub total_pages: Option<i64>,
    pub percent_complete: f64,
    pub last_read_at: Option<String>,
    pub zoom: Option<f64>,
    pub fit_mode: String,
    pub scroll_mode: String,
    pub reading_mode: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BookRecord {
    pub id: String,
    pub title: String,
    pub author: Option<String>,
    pub status: String,
    pub description: Option<String>,
    pub genre: Option<String>,
    pub publication_year: Option<i64>,
    pub publisher: Option<String>,
    pub isbn: Option<String>,
    pub language: Option<String>,
    pub page_count: Option<i64>,
    pub rating: Option<i64>,
    pub favorite: bool,
    pub notes: Option<String>,
    pub source: String,
    pub external_id: Option<String>,
    pub started_at: Option<String>,
    pub completed_at: Option<String>,
    pub added_at: String,
    pub updated_at: String,
    #[serde(default)]
    pub file: Option<BookFileRecord>,
    #[serde(default)]
    pub progress: Option<BookProgressRecord>,
    #[serde(default)]
    pub shelf_ids: Vec<String>,
    #[serde(default)]
    pub tags: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BookInput {
    pub id: Option<String>,
    pub title: String,
    pub author: Option<String>,
    pub status: String,
    pub description: Option<String>,
    pub genre: Option<String>,
    pub publication_year: Option<i64>,
    pub publisher: Option<String>,
    pub isbn: Option<String>,
    pub language: Option<String>,
    pub page_count: Option<i64>,
    pub rating: Option<i64>,
    pub favorite: bool,
    pub notes: Option<String>,
    pub source: String,
    pub external_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BookShelfRecord {
    pub id: String,
    pub name: String,
    pub color: Option<String>,
    pub icon: Option<String>,
    pub is_system: bool,
    pub sort_order: i64,
    pub created_at: String,
    #[serde(default)]
    pub book_count: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BookmarkRecord {
    pub id: String,
    pub book_id: String,
    pub page: i64,
    pub label: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AnnotationRecord {
    pub id: String,
    pub book_id: String,
    pub page: i64,
    pub kind: String, // 'highlight' | 'note'
    pub excerpt: String,
    pub selection_text: Option<String>,
    pub color: Option<String>,
    pub note: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReadingSessionRecord {
    pub id: String,
    pub book_id: String,
    pub started_at: String,
    pub ended_at: Option<String>,
    pub pages_read: i64,
    pub start_page: Option<i64>,
    pub end_page: Option<i64>,
    pub duration_seconds: i64,
    pub manual: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReadingGoalRecord {
    pub id: String,
    pub period: String, // 'daily' | 'monthly' | 'annual'
    pub metric: String, // 'books' | 'pages' | 'minutes'
    pub target: i64,
    pub year: i64,
    pub month: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct JournalEntryRecord {
    pub id: String,
    pub book_id: String,
    pub title: Option<String>,
    pub entry_type: String, // 'reflection' | 'quote' | 'review'
    pub content: String,
    pub page: Option<i64>,
    /// JSON-encoded string array, same "store raw, parse on the frontend"
    /// convention as `journal_entries.tags` in LIFEOS.
    pub tags: String,
    pub favorite: bool,
    pub entry_date: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReadingStats {
    pub total_books: i64,
    pub completed_books: i64,
    pub currently_reading: i64,
    pub want_to_read: i64,
    pub total_pages_read: i64,
    pub total_reading_seconds: i64,
    pub current_streak_days: i64,
    pub monthly_books_completed: Vec<MonthCount>,
    pub favourite_genres: Vec<NameCount>,
    pub frequent_authors: Vec<NameCount>,
    pub annual_goal_progress: Option<GoalProgress>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MonthCount {
    pub month: String, // 'YYYY-MM'
    pub count: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NameCount {
    pub name: String,
    pub count: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GoalProgress {
    pub metric: String,
    pub target: i64,
    pub progress: i64,
}

/// Result of importing one file: either a new book was created, the file
/// was already in the library (duplicate, matched by sha256), or the
/// import failed for a specific file (kept per-file so a batch import of
/// many PDFs can report which ones succeeded).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportResult {
    pub original_name: String,
    pub outcome: String, // 'imported' | 'duplicate' | 'error'
    pub book: Option<BookRecord>,
    pub error: Option<String>,
}

/// A search hit from an external metadata provider (currently Google
/// Books). Never includes a download link — discovery is metadata-only,
/// per the "no pirated repositories" requirement.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DiscoveryResult {
    pub external_id: String,
    pub title: String,
    pub author: Option<String>,
    pub description: Option<String>,
    pub publisher: Option<String>,
    pub publication_year: Option<i64>,
    pub isbn: Option<String>,
    pub page_count: Option<i64>,
    pub cover_url: Option<String>,
    pub genre: Option<String>,
}
