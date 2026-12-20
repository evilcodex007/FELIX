//! Shared serde types for the Phase 6 Music Universe (local library +
//! player). Mirrors the precedent set by `book_types.rs`: one file the
//! frontend's `src/services/music.ts` checks field names against.

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TrackRecord {
    pub id: String,
    pub title: String,
    pub artist: Option<String>,
    pub album: Option<String>,
    pub file_path: String,
    pub duration_seconds: Option<f64>,
    pub artwork_path: Option<String>,
    pub track_no: Option<i64>,
    pub year: Option<i64>,
    pub genre: Option<String>,
    pub favorite: bool,
    pub play_count: i64,
    pub file_size_bytes: Option<i64>,
    pub added_at: String,
    /// True when `file_path` no longer exists on disk (moved/deleted
    /// outside FELIX) — surfaced honestly instead of failing silently.
    #[serde(default)]
    pub missing: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportTrackResult {
    pub original_name: String,
    pub outcome: String, // 'imported' | 'duplicate' | 'error'
    pub track: Option<TrackRecord>,
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaylistRecord {
    pub id: String,
    pub name: String,
    pub description: Option<String>,
    pub created_at: String,
    pub updated_at: String,
    #[serde(default)]
    pub track_ids: Vec<String>,
}
