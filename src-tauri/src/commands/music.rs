//! Phase 6: Music Universe backend commands — local library + player
//! only (see migrations/0007_music.sql for the scope note on why online
//! streaming/lyrics/songwriting are deliberately absent here). All real
//! filesystem/SQLite work lives here; the frontend never touches the
//! filesystem or the database directly (per ARCHITECTURE.md's
//! "no bypassing the backend" rule).

use crate::music_types::*;
use crate::state::AppState;
use rusqlite::{params, OptionalExtension};
use sha2::{Digest, Sha256};
use std::io::Read;
use std::path::PathBuf;
use tauri::{AppHandle, Manager, State};

fn db_err<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

/// FELIX's own music storage directory, inside the app-data dir — never
/// the OS temp dir, so imported tracks survive a restart, and so the
/// `assetProtocol` scope (`$APPDATA/music/**`) can serve them directly to
/// `<audio>` for real streaming playback instead of a base64 round-trip.
fn music_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(db_err)?.join("music");
    std::fs::create_dir_all(&dir).map_err(db_err)?;
    Ok(dir)
}

fn hash_file(path: &std::path::Path) -> Result<String, String> {
    let mut file = std::fs::File::open(path).map_err(db_err)?;
    let mut hasher = Sha256::new();
    let mut buf = [0u8; 65536];
    loop {
        let n = file.read(&mut buf).map_err(db_err)?;
        if n == 0 {
            break;
        }
        hasher.update(&buf[..n]);
    }
    Ok(format!("{:x}", hasher.finalize()))
}

/// Real tag/duration extraction via `lofty` — never fabricated. A file
/// `lofty` can't parse (corrupt, unsupported codec) simply yields `None`s
/// and the caller falls back to the filename, per the project's
/// established "no fake metadata" pattern (mirrors `extract_pdf_meta` in
/// books.rs).
struct AudioMeta {
    title: Option<String>,
    artist: Option<String>,
    album: Option<String>,
    genre: Option<String>,
    track_no: Option<i64>,
    year: Option<i64>,
    duration_seconds: Option<f64>,
}

fn extract_audio_meta(path: &std::path::Path) -> AudioMeta {
    use lofty::file::AudioFile;
    use lofty::prelude::*;
    use lofty::probe::Probe;

    let probed = Probe::open(path).and_then(|p| p.read());
    let Ok(tagged_file) = probed else {
        return AudioMeta {
            title: None,
            artist: None,
            album: None,
            genre: None,
            track_no: None,
            year: None,
            duration_seconds: None,
        };
    };

    let duration_seconds = Some(tagged_file.properties().duration().as_secs_f64());
    let tag = tagged_file.primary_tag().or_else(|| tagged_file.first_tag());

    match tag {
        Some(tag) => AudioMeta {
            title: tag.title().map(|s| s.to_string()),
            artist: tag.artist().map(|s| s.to_string()),
            album: tag.album().map(|s| s.to_string()),
            genre: tag.genre().map(|s| s.to_string()),
            track_no: tag.track().map(|n| n as i64),
            year: tag.year().map(|n| n as i64),
            duration_seconds,
        },
        None => AudioMeta {
            title: None,
            artist: None,
            album: None,
            genre: None,
            track_no: None,
            year: None,
            duration_seconds,
        },
    }
}

const AUDIO_EXTENSIONS: &[&str] = &["mp3", "flac", "wav", "ogg", "m4a", "aac", "opus"];

fn row_to_track(row: &rusqlite::Row) -> rusqlite::Result<TrackRecord> {
    let file_path: String = row.get("file_path")?;
    Ok(TrackRecord {
        id: row.get("id")?,
        title: row.get("title")?,
        artist: row.get("artist")?,
        album: row.get("album")?,
        file_path: file_path.clone(),
        duration_seconds: row.get("duration_seconds")?,
        artwork_path: row.get("artwork_path")?,
        track_no: row.get("track_no")?,
        year: row.get("year")?,
        genre: row.get("genre")?,
        favorite: row.get::<_, i64>("favorite")? != 0,
        play_count: row.get("play_count")?,
        file_size_bytes: row.get("file_size_bytes")?,
        added_at: row.get("added_at")?,
        missing: !std::path::Path::new(&file_path).exists(),
    })
}

// ---------------------------------------------------------------------
// Library
// ---------------------------------------------------------------------

#[tauri::command]
pub fn list_tracks(state: State<AppState>) -> Result<Vec<TrackRecord>, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let mut stmt = conn
        .prepare("SELECT * FROM music_tracks ORDER BY added_at DESC")
        .map_err(db_err)?;
    let tracks = stmt
        .query_map([], row_to_track)
        .map_err(db_err)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(db_err)?;
    Ok(tracks)
}

#[tauri::command]
pub fn delete_track(app: AppHandle, state: State<AppState>, id: String) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let path: Option<String> = conn
        .query_row(
            "SELECT file_path FROM music_tracks WHERE id = ?1",
            params![id],
            |r| r.get(0),
        )
        .optional()
        .map_err(db_err)?;
    conn.execute("DELETE FROM music_tracks WHERE id = ?1", params![id])
        .map_err(db_err)?;
    drop(conn);
    if let Some(path) = path {
        // Only remove files FELIX itself copied into its own music dir —
        // never touch a path outside it (defensive, in case of future
        // direct-reference imports).
        if PathBuf::from(&path).starts_with(music_dir(&app)?) {
            let _ = std::fs::remove_file(path);
        }
    }
    Ok(())
}

#[tauri::command]
pub fn set_track_favorite(state: State<AppState>, id: String, favorite: bool) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute(
        "UPDATE music_tracks SET favorite = ?1 WHERE id = ?2",
        params![favorite as i64, id],
    )
    .map_err(db_err)?;
    Ok(())
}

/// Called by the player when a track finishes (or is skipped past a
/// threshold) — real, user-driven playback counting, not a fabricated
/// "popularity" number.
#[tauri::command]
pub fn record_track_played(state: State<AppState>, id: String) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute(
        "UPDATE music_tracks SET play_count = play_count + 1 WHERE id = ?1",
        params![id],
    )
    .map_err(db_err)?;
    conn.execute(
        "INSERT INTO playback_history (track_id) VALUES (?1)",
        params![id],
    )
    .map_err(db_err)?;
    Ok(())
}

/// Import one or more local audio files: copies each into FELIX's own
/// music directory (never keeps pointing at the original, possibly
/// removable/temp, source path), hashes it for duplicate detection,
/// extracts whatever real tag metadata `lofty` can read, and inserts a
/// `music_tracks` row. Returns one `ImportTrackResult` per input path so
/// a multi-file drag-and-drop reports success/duplicate/error per file
/// rather than failing the whole batch on one bad file.
#[tauri::command]
pub async fn import_tracks(
    app: AppHandle,
    state: State<'_, AppState>,
    paths: Vec<String>,
) -> Result<Vec<ImportTrackResult>, String> {
    let dir = music_dir(&app)?;
    let mut results = Vec::with_capacity(paths.len());

    for src_path in paths {
        let src = PathBuf::from(&src_path);
        let original_name = src
            .file_name()
            .map(|n| n.to_string_lossy().to_string())
            .unwrap_or_else(|| "Untitled".to_string());

        let outcome = (|| -> Result<ImportTrackResult, String> {
            let original_name = original_name.clone();
            if !src.exists() {
                return Err("File not found".to_string());
            }
            let ext = src
                .extension()
                .map(|e| e.to_string_lossy().to_lowercase())
                .unwrap_or_default();
            if !AUDIO_EXTENSIONS.contains(&ext.as_str()) {
                return Err(format!("Unsupported audio format: .{ext}"));
            }

            let hash = hash_file(&src)?;
            let conn = state.db.conn.lock().map_err(db_err)?;
            let existing_id: Option<String> = conn
                .query_row(
                    "SELECT id FROM music_tracks WHERE file_hash = ?1",
                    params![hash],
                    |r| r.get(0),
                )
                .optional()
                .map_err(db_err)?;
            if let Some(existing_id) = existing_id {
                let track = conn
                    .query_row(
                        "SELECT * FROM music_tracks WHERE id = ?1",
                        params![existing_id],
                        row_to_track,
                    )
                    .map_err(db_err)?;
                drop(conn);
                return Ok(ImportTrackResult {
                    original_name,
                    outcome: "duplicate".to_string(),
                    track: Some(track),
                    error: None,
                });
            }
            drop(conn);

            let size = std::fs::metadata(&src).map_err(db_err)?.len() as i64;
            let id = uuid::Uuid::new_v4().to_string();
            let dest = dir.join(format!("{id}.{ext}"));
            std::fs::copy(&src, &dest).map_err(db_err)?;

            let meta = extract_audio_meta(&dest);
            let title = meta.title.unwrap_or_else(|| {
                original_name
                    .rsplit_once('.')
                    .map(|(stem, _)| stem.to_string())
                    .unwrap_or_else(|| original_name.clone())
            });

            let conn = state.db.conn.lock().map_err(db_err)?;
            conn.execute(
                "INSERT INTO music_tracks
                    (id, title, artist, album, file_path, duration_seconds,
                     track_no, year, genre, file_hash, file_size_bytes)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)",
                params![
                    id,
                    title,
                    meta.artist,
                    meta.album,
                    dest.to_string_lossy().to_string(),
                    meta.duration_seconds,
                    meta.track_no,
                    meta.year,
                    meta.genre,
                    hash,
                    size,
                ],
            )
            .map_err(db_err)?;
            let track = conn
                .query_row("SELECT * FROM music_tracks WHERE id = ?1", params![id], row_to_track)
                .map_err(db_err)?;
            drop(conn);

            Ok(ImportTrackResult {
                original_name,
                outcome: "imported".to_string(),
                track: Some(track),
                error: None,
            })
        })();

        results.push(outcome.unwrap_or_else(|e| ImportTrackResult {
            original_name,
            outcome: "error".to_string(),
            track: None,
            error: Some(e),
        }));
    }

    Ok(results)
}

// ---------------------------------------------------------------------
// Playlists
// ---------------------------------------------------------------------

fn hydrate_playlists(conn: &rusqlite::Connection, playlists: &mut [PlaylistRecord]) -> Result<(), String> {
    for playlist in playlists.iter_mut() {
        let mut stmt = conn
            .prepare("SELECT track_id FROM playlist_tracks WHERE playlist_id = ?1 ORDER BY sort_order ASC")
            .map_err(db_err)?;
        playlist.track_ids = stmt
            .query_map(params![playlist.id], |r| r.get(0))
            .map_err(db_err)?
            .collect::<Result<Vec<_>, _>>()
            .map_err(db_err)?;
    }
    Ok(())
}

fn row_to_playlist(row: &rusqlite::Row) -> rusqlite::Result<PlaylistRecord> {
    Ok(PlaylistRecord {
        id: row.get("id")?,
        name: row.get("name")?,
        description: row.get("description")?,
        created_at: row.get("created_at")?,
        updated_at: row.get("updated_at")?,
        track_ids: Vec::new(),
    })
}

#[tauri::command]
pub fn list_playlists(state: State<AppState>) -> Result<Vec<PlaylistRecord>, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let mut stmt = conn
        .prepare("SELECT * FROM playlists ORDER BY updated_at DESC")
        .map_err(db_err)?;
    let mut playlists = stmt
        .query_map([], row_to_playlist)
        .map_err(db_err)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(db_err)?;
    hydrate_playlists(&conn, &mut playlists)?;
    Ok(playlists)
}

#[tauri::command]
pub fn save_playlist(
    state: State<AppState>,
    id: Option<String>,
    name: String,
    description: Option<String>,
) -> Result<PlaylistRecord, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let id = match id {
        Some(existing) => {
            conn.execute(
                "UPDATE playlists SET name = ?1, description = ?2, updated_at = datetime('now') WHERE id = ?3",
                params![name, description, existing],
            )
            .map_err(db_err)?;
            existing
        }
        None => {
            let new_id = uuid::Uuid::new_v4().to_string();
            conn.execute(
                "INSERT INTO playlists (id, name, description) VALUES (?1, ?2, ?3)",
                params![new_id, name, description],
            )
            .map_err(db_err)?;
            new_id
        }
    };
    let mut playlist = conn
        .query_row("SELECT * FROM playlists WHERE id = ?1", params![id], row_to_playlist)
        .map_err(db_err)?;
    hydrate_playlists(&conn, std::slice::from_mut(&mut playlist))?;
    Ok(playlist)
}

#[tauri::command]
pub fn delete_playlist(state: State<AppState>, id: String) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute("DELETE FROM playlists WHERE id = ?1", params![id])
        .map_err(db_err)?;
    Ok(())
}

#[tauri::command]
pub fn set_playlist_tracks(state: State<AppState>, playlist_id: String, track_ids: Vec<String>) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute(
        "DELETE FROM playlist_tracks WHERE playlist_id = ?1",
        params![playlist_id],
    )
    .map_err(db_err)?;
    for (i, track_id) in track_ids.iter().enumerate() {
        conn.execute(
            "INSERT INTO playlist_tracks (playlist_id, track_id, sort_order) VALUES (?1, ?2, ?3)",
            params![playlist_id, track_id, i as i64],
        )
        .map_err(db_err)?;
    }
    conn.execute(
        "UPDATE playlists SET updated_at = datetime('now') WHERE id = ?1",
        params![playlist_id],
    )
    .map_err(db_err)?;
    Ok(())
}
