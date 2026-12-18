//! Phase 5: Books backend commands. All real filesystem/SQLite work lives
//! here; the frontend never touches the filesystem or the database
//! directly (per ARCHITECTURE.md's "no bypassing the backend" rule).

use crate::book_types::*;
use crate::state::AppState;
use rusqlite::{params, OptionalExtension};
use sha2::{Digest, Sha256};
use std::io::Read;
use std::path::PathBuf;
use tauri::{AppHandle, Manager, State};

fn db_err<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

/// FELIX's own books storage directory, inside the app-data dir Tauri
/// already uses for the SQLite file — never the OS temp dir, so imported
/// files survive a restart (spec §4: "not temp browser paths").
fn books_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(db_err)?
        .join("books");
    std::fs::create_dir_all(&dir).map_err(db_err)?;
    Ok(dir)
}

/// Reserved for a future cover-extraction pass (first-page thumbnail or
/// an embedded cover image); not used yet, but kept rather than stubbed
/// out so `book_files.cover_path`'s storage location is already decided.
#[allow(dead_code)]
fn covers_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = books_dir(app)?.join("covers");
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

/// Best-effort PDF metadata extraction: title/author from the Info
/// dictionary (when present), page count from the page tree. A PDF that
/// `lopdf` can't parse (corrupt, encrypted in a way it doesn't support)
/// simply yields `None`s — the caller falls back to the filename and lets
/// the user edit metadata manually, per spec §4's honesty requirement.
struct PdfMeta {
    title: Option<String>,
    author: Option<String>,
    page_count: Option<i64>,
}

fn extract_pdf_meta(path: &std::path::Path) -> PdfMeta {
    let doc = match lopdf::Document::load(path) {
        Ok(d) => d,
        Err(_) => {
            return PdfMeta {
                title: None,
                author: None,
                page_count: None,
            }
        }
    };
    let page_count = Some(doc.get_pages().len() as i64);
    let mut title = None;
    let mut author = None;
    if let Ok(trailer_info) = doc.trailer.get(b"Info") {
        if let Ok(info_ref) = trailer_info.as_reference() {
            if let Ok(obj) = doc.get_object(info_ref) {
                if let Ok(dict) = obj.as_dict() {
                    title = dict
                        .get(b"Title")
                        .ok()
                        .and_then(|v| v.as_str().ok())
                        .map(|b| String::from_utf8_lossy(b).trim().to_string())
                        .filter(|s| !s.is_empty());
                    author = dict
                        .get(b"Author")
                        .ok()
                        .and_then(|v| v.as_str().ok())
                        .map(|b| String::from_utf8_lossy(b).trim().to_string())
                        .filter(|s| !s.is_empty());
                }
            }
        }
    }
    PdfMeta {
        title,
        author,
        page_count,
    }
}

fn row_to_book(row: &rusqlite::Row) -> rusqlite::Result<BookRecord> {
    Ok(BookRecord {
        id: row.get("id")?,
        title: row.get("title")?,
        author: row.get("author")?,
        status: row.get("status")?,
        description: row.get("description")?,
        genre: row.get("genre")?,
        publication_year: row.get("publication_year")?,
        publisher: row.get("publisher")?,
        isbn: row.get("isbn")?,
        language: row.get("language")?,
        page_count: row.get("page_count")?,
        rating: row.get("rating")?,
        favorite: row.get::<_, i64>("favorite")? != 0,
        notes: row.get("notes")?,
        source: row.get("source")?,
        external_id: row.get("external_id")?,
        started_at: row.get("started_at")?,
        completed_at: row.get("completed_at")?,
        added_at: row.get("added_at")?,
        updated_at: row.get("updated_at")?,
        file: None,
        progress: None,
        shelf_ids: Vec::new(),
        tags: Vec::new(),
    })
}

fn hydrate_books(conn: &rusqlite::Connection, books: &mut [BookRecord]) -> Result<(), String> {
    for book in books.iter_mut() {
        book.file = conn
            .query_row(
                "SELECT file_path, original_name, file_hash, file_size_bytes, format, cover_path, missing, imported_at
                 FROM book_files WHERE book_id = ?1",
                params![book.id],
                |r| {
                    Ok(BookFileRecord {
                        file_path: r.get(0)?,
                        original_name: r.get(1)?,
                        file_hash: r.get(2)?,
                        file_size_bytes: r.get(3)?,
                        format: r.get(4)?,
                        cover_path: r.get(5)?,
                        missing: r.get::<_, i64>(6)? != 0,
                        imported_at: r.get(7)?,
                    })
                },
            )
            .optional()
            .map_err(db_err)?;

        book.progress = conn
            .query_row(
                "SELECT current_page, total_pages, percent_complete, last_read_at, zoom, fit_mode, scroll_mode, reading_mode
                 FROM book_progress WHERE book_id = ?1",
                params![book.id],
                |r| {
                    Ok(BookProgressRecord {
                        current_page: r.get(0)?,
                        total_pages: r.get(1)?,
                        percent_complete: r.get(2)?,
                        last_read_at: r.get(3)?,
                        zoom: r.get(4)?,
                        fit_mode: r.get(5)?,
                        scroll_mode: r.get(6)?,
                        reading_mode: r.get(7)?,
                    })
                },
            )
            .optional()
            .map_err(db_err)?;

        let mut shelf_stmt = conn
            .prepare("SELECT shelf_id FROM book_shelf_members WHERE book_id = ?1")
            .map_err(db_err)?;
        book.shelf_ids = shelf_stmt
            .query_map(params![book.id], |r| r.get::<_, String>(0))
            .map_err(db_err)?
            .collect::<Result<Vec<_>, _>>()
            .map_err(db_err)?;

        let mut tag_stmt = conn
            .prepare(
                "SELECT bt.name FROM book_tags bt
                 JOIN book_tag_assignments bta ON bta.tag_id = bt.id
                 WHERE bta.book_id = ?1",
            )
            .map_err(db_err)?;
        book.tags = tag_stmt
            .query_map(params![book.id], |r| r.get::<_, String>(0))
            .map_err(db_err)?
            .collect::<Result<Vec<_>, _>>()
            .map_err(db_err)?;
    }
    Ok(())
}

#[tauri::command]
pub fn list_books(state: State<AppState>) -> Result<Vec<BookRecord>, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let mut stmt = conn
        .prepare("SELECT * FROM books ORDER BY updated_at DESC")
        .map_err(db_err)?;
    let mut books = stmt
        .query_map([], row_to_book)
        .map_err(db_err)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(db_err)?;
    hydrate_books(&conn, &mut books)?;
    Ok(books)
}

#[tauri::command]
pub fn get_book(state: State<AppState>, id: String) -> Result<Option<BookRecord>, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let book = conn
        .query_row("SELECT * FROM books WHERE id = ?1", params![id], row_to_book)
        .optional()
        .map_err(db_err)?;
    match book {
        Some(mut b) => {
            hydrate_books(&conn, std::slice::from_mut(&mut b))?;
            Ok(Some(b))
        }
        None => Ok(None),
    }
}

/// Create or update a book's catalog metadata (title/author/description/
/// status/etc). Does not touch the file or reading progress — those go
/// through `import_book_files` and the reader's own progress-save command.
#[tauri::command]
pub fn save_book(state: State<AppState>, book: BookInput) -> Result<BookRecord, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let id = book.id.clone().unwrap_or_else(|| uuid::Uuid::new_v4().to_string());
    conn.execute(
        "INSERT INTO books (
            id, title, author, file_path, format, status, description, genre,
            publication_year, publisher, isbn, language, page_count, rating,
            favorite, notes, source, external_id, updated_at
         ) VALUES (?1, ?2, ?3, '', '', ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, datetime('now'))
         ON CONFLICT (id) DO UPDATE SET
            title = excluded.title, author = excluded.author, status = excluded.status,
            description = excluded.description, genre = excluded.genre,
            publication_year = excluded.publication_year, publisher = excluded.publisher,
            isbn = excluded.isbn, language = excluded.language, page_count = excluded.page_count,
            rating = excluded.rating, favorite = excluded.favorite, notes = excluded.notes,
            source = excluded.source, external_id = excluded.external_id, updated_at = datetime('now')",
        params![
            id, book.title, book.author, book.status, book.description, book.genre,
            book.publication_year, book.publisher, book.isbn, book.language, book.page_count,
            book.rating, book.favorite as i64, book.notes, book.source, book.external_id
        ],
    )
    .map_err(db_err)?;

    // Keep book_progress's total_pages in sync when the catalog page count
    // is set/edited after the fact (e.g. a discovery-added book that the
    // user later fills in manually).
    if let Some(pages) = book.page_count {
        conn.execute(
            "INSERT INTO book_progress (book_id, total_pages) VALUES (?1, ?2)
             ON CONFLICT (book_id) DO UPDATE SET total_pages = excluded.total_pages",
            params![id, pages],
        )
        .map_err(db_err)?;
    }

    drop(conn);
    get_book(state, id).map(|b| b.expect("just inserted"))
}

#[tauri::command]
pub fn delete_book(app: AppHandle, state: State<AppState>, id: String) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let file_path: Option<String> = conn
        .query_row("SELECT file_path FROM book_files WHERE book_id = ?1", params![id], |r| r.get(0))
        .optional()
        .map_err(db_err)?;
    conn.execute("DELETE FROM books WHERE id = ?1", params![id])
        .map_err(db_err)?;
    drop(conn);
    // Remove the stored copy of the file too — "Remove from Library" means
    // the imported PDF is actually deleted from FELIX's books directory,
    // not just unlinked from the catalog row.
    if let Some(path) = file_path {
        let _ = std::fs::remove_file(path);
    }
    let _ = app; // reserved: covers currently live alongside the pdf and are removed by the same OS call if colocated
    Ok(())
}

#[tauri::command]
pub fn set_book_status(state: State<AppState>, id: String, status: String) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let now_field = match status.as_str() {
        "reading" => "started_at = COALESCE(started_at, datetime('now'))",
        "completed" => "completed_at = datetime('now')",
        _ => "updated_at = updated_at",
    };
    conn.execute(
        &format!(
            "UPDATE books SET status = ?1, {now_field}, updated_at = datetime('now') WHERE id = ?2"
        ),
        params![status, id],
    )
    .map_err(db_err)?;
    Ok(())
}

#[tauri::command]
pub fn set_book_favorite(state: State<AppState>, id: String, favorite: bool) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute(
        "UPDATE books SET favorite = ?1, updated_at = datetime('now') WHERE id = ?2",
        params![favorite as i64, id],
    )
    .map_err(db_err)?;
    Ok(())
}

// ---------------------------------------------------------------------
// File import
// ---------------------------------------------------------------------

/// Import one or more local PDF files: copies each into FELIX's own
/// books directory (never reads from/keeps pointing at the original
/// browser-chosen temp path), hashes it for duplicate detection, extracts
/// whatever metadata it can, and creates a catalog row + `book_files` row.
/// Returns one `ImportResult` per input path so a multi-file drag-and-drop
/// can report success/duplicate/error per file rather than failing the
/// whole batch on one bad PDF.
#[tauri::command]
pub async fn import_book_files(
    app: AppHandle,
    state: State<'_, AppState>,
    paths: Vec<String>,
) -> Result<Vec<ImportResult>, String> {
    let dir = books_dir(&app)?;
    let mut results = Vec::with_capacity(paths.len());

    for src_path in paths {
        let src = PathBuf::from(&src_path);
        let original_name = src
            .file_name()
            .map(|n| n.to_string_lossy().to_string())
            .unwrap_or_else(|| "Untitled.pdf".to_string());

        let outcome = (|| -> Result<ImportResult, String> {
            let original_name = original_name.clone();
            if !src.exists() {
                return Err("File not found".to_string());
            }
            let hash = hash_file(&src)?;

            let conn = state.db.conn.lock().map_err(db_err)?;
            let existing_book_id: Option<String> = conn
                .query_row(
                    "SELECT book_id FROM book_files WHERE file_hash = ?1",
                    params![hash],
                    |r| r.get(0),
                )
                .optional()
                .map_err(db_err)?;
            if let Some(existing_id) = existing_book_id {
                drop(conn);
                let book = get_book(state.clone(), existing_id)?;
                return Ok(ImportResult {
                    original_name,
                    outcome: "duplicate".to_string(),
                    book,
                    error: None,
                });
            }
            drop(conn);

            let size = std::fs::metadata(&src).map_err(db_err)?.len() as i64;
            let id = uuid::Uuid::new_v4().to_string();
            let ext = src
                .extension()
                .map(|e| e.to_string_lossy().to_lowercase())
                .unwrap_or_else(|| "pdf".to_string());
            let dest = dir.join(format!("{id}.{ext}"));
            std::fs::copy(&src, &dest).map_err(db_err)?;

            let meta = if ext == "pdf" {
                extract_pdf_meta(&dest)
            } else {
                PdfMeta { title: None, author: None, page_count: None }
            };
            let title = meta.title.unwrap_or_else(|| {
                original_name
                    .rsplit_once('.')
                    .map(|(stem, _)| stem.to_string())
                    .unwrap_or_else(|| original_name.clone())
            });

            let conn = state.db.conn.lock().map_err(db_err)?;
            conn.execute(
                "INSERT INTO books (id, title, author, file_path, format, status, page_count, source)
                 VALUES (?1, ?2, ?3, ?4, ?5, 'reading', ?6, 'import')",
                params![id, title, meta.author, dest.to_string_lossy(), ext, meta.page_count],
            )
            .map_err(db_err)?;
            conn.execute(
                "INSERT INTO book_files (book_id, file_path, original_name, file_hash, file_size_bytes, format, imported_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, datetime('now'))",
                params![id, dest.to_string_lossy(), original_name, hash, size, ext],
            )
            .map_err(db_err)?;
            conn.execute(
                "INSERT INTO book_progress (book_id, total_pages) VALUES (?1, ?2)
                 ON CONFLICT (book_id) DO UPDATE SET total_pages = excluded.total_pages",
                params![id, meta.page_count],
            )
            .map_err(db_err)?;
            drop(conn);

            let book = get_book(state.clone(), id)?;
            Ok(ImportResult {
                original_name,
                outcome: "imported".to_string(),
                book,
                error: None,
            })
        })();

        results.push(outcome.unwrap_or_else(|e| ImportResult {
            original_name,
            outcome: "error".to_string(),
            book: None,
            error: Some(e),
        }));
    }

    Ok(results)
}

/// Checks every imported book's file still exists on disk, flagging any
/// that have been moved/deleted outside FELIX since the last check —
/// spec §4's "handle missing/moved files gracefully", rather than the
/// catalog entry silently vanishing or the reader crashing on open.
#[tauri::command]
pub fn check_missing_files(state: State<AppState>) -> Result<Vec<String>, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let mut stmt = conn
        .prepare("SELECT book_id, file_path, missing FROM book_files")
        .map_err(db_err)?;
    let rows: Vec<(String, String, bool)> = stmt
        .query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get::<_, i64>(2)? != 0)))
        .map_err(db_err)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(db_err)?;

    let mut now_missing = Vec::new();
    for (book_id, path, was_missing) in rows {
        let exists = std::path::Path::new(&path).exists();
        if exists == was_missing {
            conn.execute(
                "UPDATE book_files SET missing = ?1 WHERE book_id = ?2",
                params![(!exists) as i64, book_id],
            )
            .map_err(db_err)?;
        }
        if !exists {
            now_missing.push(book_id);
        }
    }
    Ok(now_missing)
}

/// Reads the imported PDF's bytes for the frontend's pdf.js renderer,
/// base64-encoded (Tauri's IPC is JSON; a dedicated binary-stream command
/// isn't worth the complexity at this scale of file). Capped implicitly
/// by Tauri's IPC payload limits — fine for typical ebook-sized PDFs.
#[tauri::command]
pub fn read_book_file(state: State<AppState>, book_id: String) -> Result<String, String> {
    use base64::Engine;
    let conn = state.db.conn.lock().map_err(db_err)?;
    let path: String = conn
        .query_row("SELECT file_path FROM book_files WHERE book_id = ?1", params![book_id], |r| r.get(0))
        .map_err(|_| "This book has no imported file".to_string())?;
    drop(conn);
    let bytes = std::fs::read(&path).map_err(|e| format!("Could not read the file: {e}"))?;
    Ok(base64::engine::general_purpose::STANDARD.encode(bytes))
}

// ---------------------------------------------------------------------
// Progress / reading position
// ---------------------------------------------------------------------

#[tauri::command]
pub fn save_book_progress(
    state: State<AppState>,
    book_id: String,
    current_page: i64,
    total_pages: Option<i64>,
    zoom: Option<f64>,
    fit_mode: String,
    scroll_mode: String,
    reading_mode: String,
) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let percent = match total_pages {
        Some(t) if t > 0 => (current_page as f64 / t as f64 * 100.0).clamp(0.0, 100.0),
        _ => 0.0,
    };
    conn.execute(
        "INSERT INTO book_progress (book_id, current_page, total_pages, percent_complete, last_read_at, zoom, fit_mode, scroll_mode, reading_mode)
         VALUES (?1, ?2, ?3, ?4, datetime('now'), ?5, ?6, ?7, ?8)
         ON CONFLICT (book_id) DO UPDATE SET
            current_page = excluded.current_page,
            total_pages = COALESCE(excluded.total_pages, book_progress.total_pages),
            percent_complete = excluded.percent_complete,
            last_read_at = excluded.last_read_at,
            zoom = excluded.zoom, fit_mode = excluded.fit_mode,
            scroll_mode = excluded.scroll_mode, reading_mode = excluded.reading_mode",
        params![book_id, current_page, total_pages, percent, zoom, fit_mode, scroll_mode, reading_mode],
    )
    .map_err(db_err)?;
    conn.execute(
        "UPDATE books SET status = CASE WHEN status = 'want_to_read' THEN 'reading' ELSE status END,
            started_at = COALESCE(started_at, datetime('now')), updated_at = datetime('now')
         WHERE id = ?1",
        params![book_id],
    )
    .map_err(db_err)?;
    Ok(())
}

// ---------------------------------------------------------------------
// Shelves
// ---------------------------------------------------------------------

#[tauri::command]
pub fn list_shelves(state: State<AppState>) -> Result<Vec<BookShelfRecord>, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let mut stmt = conn
        .prepare(
            "SELECT s.id, s.name, s.color, s.icon, s.is_system, s.sort_order, s.created_at,
                    (SELECT COUNT(*) FROM book_shelf_members m WHERE m.shelf_id = s.id)
             FROM book_shelves s ORDER BY s.sort_order ASC",
        )
        .map_err(db_err)?;
    let rows = stmt
        .query_map([], |r| {
            Ok(BookShelfRecord {
                id: r.get(0)?,
                name: r.get(1)?,
                color: r.get(2)?,
                icon: r.get(3)?,
                is_system: r.get::<_, i64>(4)? != 0,
                sort_order: r.get(5)?,
                created_at: r.get(6)?,
                book_count: r.get(7)?,
            })
        })
        .map_err(db_err)?;
    rows.collect::<Result<Vec<_>, _>>().map_err(db_err)
}

#[tauri::command]
pub fn save_shelf(state: State<AppState>, shelf: BookShelfRecord) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute(
        "INSERT INTO book_shelves (id, name, color, icon, is_system, sort_order)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)
         ON CONFLICT (id) DO UPDATE SET name = excluded.name, color = excluded.color,
            icon = excluded.icon, sort_order = excluded.sort_order",
        params![shelf.id, shelf.name, shelf.color, shelf.icon, shelf.is_system as i64, shelf.sort_order],
    )
    .map_err(db_err)?;
    Ok(())
}

#[tauri::command]
pub fn delete_shelf(state: State<AppState>, id: String) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let is_system: bool = conn
        .query_row("SELECT is_system FROM book_shelves WHERE id = ?1", params![id], |r| r.get::<_, i64>(0))
        .map(|v| v != 0)
        .map_err(db_err)?;
    if is_system {
        return Err("The Favourites shelf can't be deleted.".to_string());
    }
    conn.execute("DELETE FROM book_shelves WHERE id = ?1", params![id])
        .map_err(db_err)?;
    Ok(())
}

#[tauri::command]
pub fn set_shelf_membership(
    state: State<AppState>,
    shelf_id: String,
    book_id: String,
    on_shelf: bool,
) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    if on_shelf {
        conn.execute(
            "INSERT OR IGNORE INTO book_shelf_members (shelf_id, book_id) VALUES (?1, ?2)",
            params![shelf_id, book_id],
        )
        .map_err(db_err)?;
    } else {
        conn.execute(
            "DELETE FROM book_shelf_members WHERE shelf_id = ?1 AND book_id = ?2",
            params![shelf_id, book_id],
        )
        .map_err(db_err)?;
    }
    Ok(())
}

// ---------------------------------------------------------------------
// Bookmarks + annotations
// ---------------------------------------------------------------------

#[tauri::command]
pub fn list_bookmarks(state: State<AppState>, book_id: String) -> Result<Vec<BookmarkRecord>, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let mut stmt = conn
        .prepare("SELECT id, book_id, page, label, created_at FROM bookmarks WHERE book_id = ?1 ORDER BY page ASC")
        .map_err(db_err)?;
    let rows = stmt
        .query_map(params![book_id], |r| {
            Ok(BookmarkRecord { id: r.get(0)?, book_id: r.get(1)?, page: r.get(2)?, label: r.get(3)?, created_at: r.get(4)? })
        })
        .map_err(db_err)?;
    rows.collect::<Result<Vec<_>, _>>().map_err(db_err)
}

#[tauri::command]
pub fn add_bookmark(state: State<AppState>, book_id: String, page: i64, label: Option<String>) -> Result<BookmarkRecord, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let id = uuid::Uuid::new_v4().to_string();
    conn.execute(
        "INSERT INTO bookmarks (id, book_id, page, label) VALUES (?1, ?2, ?3, ?4)",
        params![id, book_id, page, label],
    )
    .map_err(db_err)?;
    let created_at: String = conn
        .query_row("SELECT created_at FROM bookmarks WHERE id = ?1", params![id], |r| r.get(0))
        .map_err(db_err)?;
    Ok(BookmarkRecord { id, book_id, page, label, created_at })
}

#[tauri::command]
pub fn delete_bookmark(state: State<AppState>, id: String) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute("DELETE FROM bookmarks WHERE id = ?1", params![id]).map_err(db_err)?;
    Ok(())
}

#[tauri::command]
pub fn list_annotations(state: State<AppState>, book_id: String) -> Result<Vec<AnnotationRecord>, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let mut stmt = conn
        .prepare(
            "SELECT id, book_id, page, kind, excerpt, selection_text, color, note, created_at, updated_at
             FROM highlights WHERE book_id = ?1 ORDER BY page ASC",
        )
        .map_err(db_err)?;
    let rows = stmt
        .query_map(params![book_id], |r| {
            Ok(AnnotationRecord {
                id: r.get(0)?, book_id: r.get(1)?, page: r.get(2)?, kind: r.get(3)?,
                excerpt: r.get(4)?, selection_text: r.get(5)?, color: r.get(6)?, note: r.get(7)?,
                created_at: r.get(8)?, updated_at: r.get(9)?,
            })
        })
        .map_err(db_err)?;
    rows.collect::<Result<Vec<_>, _>>().map_err(db_err)
}

#[tauri::command]
pub fn save_annotation(state: State<AppState>, annotation: AnnotationRecord) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute(
        "INSERT INTO highlights (id, book_id, page, kind, excerpt, selection_text, color, note, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, datetime('now'))
         ON CONFLICT (id) DO UPDATE SET page = excluded.page, excerpt = excluded.excerpt,
            selection_text = excluded.selection_text, color = excluded.color, note = excluded.note,
            updated_at = datetime('now')",
        params![
            annotation.id, annotation.book_id, annotation.page, annotation.kind,
            annotation.excerpt, annotation.selection_text, annotation.color, annotation.note
        ],
    )
    .map_err(db_err)?;
    Ok(())
}

#[tauri::command]
pub fn delete_annotation(state: State<AppState>, id: String) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute("DELETE FROM highlights WHERE id = ?1", params![id]).map_err(db_err)?;
    Ok(())
}

// ---------------------------------------------------------------------
// Reading sessions / tracker
// ---------------------------------------------------------------------

#[tauri::command]
pub fn list_reading_sessions(state: State<AppState>, book_id: Option<String>) -> Result<Vec<ReadingSessionRecord>, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let sql = if book_id.is_some() {
        "SELECT id, book_id, started_at, ended_at, pages_read, start_page, end_page, duration_seconds, manual
         FROM reading_sessions WHERE book_id = ?1 ORDER BY started_at DESC"
    } else {
        "SELECT id, book_id, started_at, ended_at, pages_read, start_page, end_page, duration_seconds, manual
         FROM reading_sessions ORDER BY started_at DESC LIMIT 500"
    };
    let mut stmt = conn.prepare(sql).map_err(db_err)?;
    let map_row = |r: &rusqlite::Row| {
        Ok(ReadingSessionRecord {
            id: r.get(0)?, book_id: r.get(1)?, started_at: r.get(2)?, ended_at: r.get(3)?,
            pages_read: r.get(4)?, start_page: r.get(5)?, end_page: r.get(6)?,
            duration_seconds: r.get(7)?, manual: r.get::<_, i64>(8)? != 0,
        })
    };
    let rows = if let Some(id) = book_id {
        stmt.query_map(params![id], map_row).map_err(db_err)?
    } else {
        stmt.query_map([], map_row).map_err(db_err)?
    };
    rows.collect::<Result<Vec<_>, _>>().map_err(db_err)
}

/// Starts (or logs, if `manual`) a reading session. The in-app PDF reader
/// calls this on open and `end_reading_session` on close/background;
/// `manual` sessions are inserted already-complete in one call, for users
/// who read a physical/external copy and want FELIX's tracker to still
/// count it.
#[tauri::command]
pub fn start_reading_session(state: State<AppState>, book_id: String, start_page: Option<i64>) -> Result<ReadingSessionRecord, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let id = uuid::Uuid::new_v4().to_string();
    conn.execute(
        "INSERT INTO reading_sessions (id, book_id, started_at, start_page) VALUES (?1, ?2, datetime('now'), ?3)",
        params![id, book_id, start_page],
    )
    .map_err(db_err)?;
    let started_at: String = conn
        .query_row("SELECT started_at FROM reading_sessions WHERE id = ?1", params![id], |r| r.get(0))
        .map_err(db_err)?;
    Ok(ReadingSessionRecord {
        id, book_id, started_at, ended_at: None, pages_read: 0, start_page, end_page: None,
        duration_seconds: 0, manual: false,
    })
}

#[tauri::command]
pub fn end_reading_session(state: State<AppState>, id: String, end_page: Option<i64>) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let (started_at, start_page): (String, Option<i64>) = conn
        .query_row("SELECT started_at, start_page FROM reading_sessions WHERE id = ?1", params![id], |r| Ok((r.get(0)?, r.get(1)?)))
        .map_err(db_err)?;
    let pages_read = match (start_page, end_page) {
        (Some(s), Some(e)) if e > s => e - s,
        _ => 0,
    };
    conn.execute(
        "UPDATE reading_sessions SET ended_at = datetime('now'), end_page = ?1, pages_read = ?2,
            duration_seconds = CAST((julianday(datetime('now')) - julianday(?3)) * 86400 AS INTEGER)
         WHERE id = ?4",
        params![end_page, pages_read, started_at, id],
    )
    .map_err(db_err)?;
    Ok(())
}

#[tauri::command]
pub fn log_manual_reading_session(
    state: State<AppState>,
    book_id: String,
    pages_read: i64,
    duration_minutes: i64,
    occurred_on: Option<String>,
) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let id = uuid::Uuid::new_v4().to_string();
    let started_at = occurred_on
        .unwrap_or_else(|| chrono::Utc::now().format("%Y-%m-%d %H:%M:%S").to_string());
    conn.execute(
        "INSERT INTO reading_sessions (id, book_id, started_at, ended_at, pages_read, duration_seconds, manual)
         VALUES (?1, ?2, ?3, ?3, ?4, ?5, 1)",
        params![id, book_id, started_at, pages_read, duration_minutes * 60],
    )
    .map_err(db_err)?;
    Ok(())
}

#[tauri::command]
pub fn delete_reading_session(state: State<AppState>, id: String) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute("DELETE FROM reading_sessions WHERE id = ?1", params![id]).map_err(db_err)?;
    Ok(())
}

// ---------------------------------------------------------------------
// Reading goals
// ---------------------------------------------------------------------

#[tauri::command]
pub fn list_reading_goals(state: State<AppState>) -> Result<Vec<ReadingGoalRecord>, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let mut stmt = conn.prepare("SELECT id, period, metric, target, year, month FROM reading_goals").map_err(db_err)?;
    let rows = stmt
        .query_map([], |r| {
            Ok(ReadingGoalRecord { id: r.get(0)?, period: r.get(1)?, metric: r.get(2)?, target: r.get(3)?, year: r.get(4)?, month: r.get(5)? })
        })
        .map_err(db_err)?;
    rows.collect::<Result<Vec<_>, _>>().map_err(db_err)
}

#[tauri::command]
pub fn save_reading_goal(state: State<AppState>, goal: ReadingGoalRecord) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute(
        "INSERT INTO reading_goals (id, period, metric, target, year, month, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, datetime('now'))
         ON CONFLICT (period, metric, year, month) DO UPDATE SET target = excluded.target, updated_at = datetime('now')",
        params![goal.id, goal.period, goal.metric, goal.target, goal.year, goal.month],
    )
    .map_err(db_err)?;
    Ok(())
}

#[tauri::command]
pub fn delete_reading_goal(state: State<AppState>, id: String) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute("DELETE FROM reading_goals WHERE id = ?1", params![id]).map_err(db_err)?;
    Ok(())
}

// ---------------------------------------------------------------------
// Reading journal
// ---------------------------------------------------------------------

#[tauri::command]
pub fn list_book_journal_entries(state: State<AppState>, book_id: Option<String>) -> Result<Vec<JournalEntryRecord>, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let sql = "SELECT id, book_id, title, entry_type, content, page, tags, favorite, entry_date, created_at, updated_at
               FROM reading_notes WHERE (?1 IS NULL OR book_id = ?1) ORDER BY entry_date DESC";
    let mut stmt = conn.prepare(sql).map_err(db_err)?;
    let rows = stmt
        .query_map(params![book_id], |r| {
            Ok(JournalEntryRecord {
                id: r.get(0)?, book_id: r.get(1)?, title: r.get(2)?, entry_type: r.get(3)?,
                content: r.get(4)?, page: r.get(5)?, tags: r.get(6)?, favorite: r.get::<_, i64>(7)? != 0,
                entry_date: r.get(8)?, created_at: r.get(9)?, updated_at: r.get(10)?,
            })
        })
        .map_err(db_err)?;
    rows.collect::<Result<Vec<_>, _>>().map_err(db_err)
}

#[tauri::command]
pub fn save_book_journal_entry(state: State<AppState>, entry: JournalEntryRecord) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute(
        "INSERT INTO reading_notes (id, book_id, title, entry_type, content, page, tags, favorite, entry_date, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, datetime('now'))
         ON CONFLICT (id) DO UPDATE SET title = excluded.title, entry_type = excluded.entry_type,
            content = excluded.content, page = excluded.page, tags = excluded.tags,
            favorite = excluded.favorite, entry_date = excluded.entry_date, updated_at = datetime('now')",
        params![entry.id, entry.book_id, entry.title, entry.entry_type, entry.content, entry.page, entry.tags, entry.favorite as i64, entry.entry_date],
    )
    .map_err(db_err)?;
    Ok(())
}

#[tauri::command]
pub fn delete_book_journal_entry(state: State<AppState>, id: String) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute("DELETE FROM reading_notes WHERE id = ?1", params![id]).map_err(db_err)?;
    Ok(())
}

// ---------------------------------------------------------------------
// Tags
// ---------------------------------------------------------------------

#[tauri::command]
pub fn set_book_tags(state: State<AppState>, book_id: String, tags: Vec<String>) -> Result<(), String> {
    let mut conn = state.db.conn.lock().map_err(db_err)?;
    let tx = conn.transaction().map_err(db_err)?;
    tx.execute("DELETE FROM book_tag_assignments WHERE book_id = ?1", params![book_id]).map_err(db_err)?;
    for tag in tags {
        let name = tag.trim();
        if name.is_empty() {
            continue;
        }
        let tag_id: String = tx
            .query_row("SELECT id FROM book_tags WHERE name = ?1", params![name], |r| r.get(0))
            .optional()
            .map_err(db_err)?
            .unwrap_or_else(|| uuid::Uuid::new_v4().to_string());
        tx.execute(
            "INSERT OR IGNORE INTO book_tags (id, name) VALUES (?1, ?2)",
            params![tag_id, name],
        )
        .map_err(db_err)?;
        tx.execute(
            "INSERT OR IGNORE INTO book_tag_assignments (book_id, tag_id) VALUES (?1, ?2)",
            params![book_id, tag_id],
        )
        .map_err(db_err)?;
    }
    tx.commit().map_err(db_err)?;
    Ok(())
}

// ---------------------------------------------------------------------
// Statistics
// ---------------------------------------------------------------------

#[tauri::command]
pub fn get_reading_stats(state: State<AppState>) -> Result<ReadingStats, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;

    let total_books: i64 = conn.query_row("SELECT COUNT(*) FROM books", [], |r| r.get(0)).map_err(db_err)?;
    let completed_books: i64 = conn
        .query_row("SELECT COUNT(*) FROM books WHERE status = 'completed'", [], |r| r.get(0))
        .map_err(db_err)?;
    let currently_reading: i64 = conn
        .query_row("SELECT COUNT(*) FROM books WHERE status = 'reading'", [], |r| r.get(0))
        .map_err(db_err)?;
    let want_to_read: i64 = conn
        .query_row("SELECT COUNT(*) FROM books WHERE status = 'want_to_read'", [], |r| r.get(0))
        .map_err(db_err)?;
    let total_pages_read: i64 = conn
        .query_row("SELECT COALESCE(SUM(pages_read), 0) FROM reading_sessions", [], |r| r.get(0))
        .map_err(db_err)?;
    let total_reading_seconds: i64 = conn
        .query_row("SELECT COALESCE(SUM(duration_seconds), 0) FROM reading_sessions", [], |r| r.get(0))
        .map_err(db_err)?;

    // Current streak: count consecutive days ending today/yesterday that
    // have at least one reading session. Computed in Rust (not SQL) for
    // clarity — the dataset is small (one row per reading day at most).
    let mut day_stmt = conn
        .prepare("SELECT DISTINCT date(started_at) FROM reading_sessions ORDER BY date(started_at) DESC")
        .map_err(db_err)?;
    let days: Vec<String> = day_stmt
        .query_map([], |r| r.get::<_, String>(0))
        .map_err(db_err)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(db_err)?;
    let current_streak_days = compute_streak(&days);

    let mut month_stmt = conn
        .prepare(
            "SELECT strftime('%Y-%m', completed_at) AS m, COUNT(*) FROM books
             WHERE status = 'completed' AND completed_at IS NOT NULL
             GROUP BY m ORDER BY m DESC LIMIT 12",
        )
        .map_err(db_err)?;
    let monthly_books_completed = month_stmt
        .query_map([], |r| Ok(MonthCount { month: r.get(0)?, count: r.get(1)? }))
        .map_err(db_err)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(db_err)?;

    let mut genre_stmt = conn
        .prepare(
            "SELECT genre, COUNT(*) FROM books WHERE genre IS NOT NULL AND genre != ''
             GROUP BY genre ORDER BY COUNT(*) DESC LIMIT 6",
        )
        .map_err(db_err)?;
    let favourite_genres = genre_stmt
        .query_map([], |r| Ok(NameCount { name: r.get(0)?, count: r.get(1)? }))
        .map_err(db_err)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(db_err)?;

    let mut author_stmt = conn
        .prepare(
            "SELECT author, COUNT(*) FROM books WHERE author IS NOT NULL AND author != ''
             GROUP BY author ORDER BY COUNT(*) DESC LIMIT 6",
        )
        .map_err(db_err)?;
    let frequent_authors = author_stmt
        .query_map([], |r| Ok(NameCount { name: r.get(0)?, count: r.get(1)? }))
        .map_err(db_err)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(db_err)?;

    let year = chrono::Utc::now().format("%Y").to_string().parse::<i64>().unwrap_or(0);
    let annual_target: Option<i64> = conn
        .query_row(
            "SELECT target FROM reading_goals WHERE period = 'annual' AND metric = 'books' AND year = ?1",
            params![year],
            |r| r.get(0),
        )
        .optional()
        .map_err(db_err)?;
    let annual_goal_progress = annual_target.map(|target| GoalProgress {
        metric: "books".to_string(),
        target,
        progress: completed_books,
    });

    Ok(ReadingStats {
        total_books, completed_books, currently_reading, want_to_read,
        total_pages_read, total_reading_seconds, current_streak_days,
        monthly_books_completed, favourite_genres, frequent_authors, annual_goal_progress,
    })
}

fn compute_streak(days_desc: &[String]) -> i64 {
    use chrono::NaiveDate;
    if days_desc.is_empty() {
        return 0;
    }
    let today = chrono::Utc::now().date_naive();
    let parsed: Vec<NaiveDate> = days_desc
        .iter()
        .filter_map(|d| NaiveDate::parse_from_str(d, "%Y-%m-%d").ok())
        .collect();
    if parsed.is_empty() {
        return 0;
    }
    // Streak only counts if the most recent reading day is today or yesterday.
    let mut expected = today;
    if parsed[0] != today && parsed[0] != today - chrono::Duration::days(1) {
        return 0;
    }
    if parsed[0] == today - chrono::Duration::days(1) {
        expected = today - chrono::Duration::days(1);
    }
    let mut streak = 0i64;
    for day in &parsed {
        if *day == expected {
            streak += 1;
            expected -= chrono::Duration::days(1);
        } else if *day < expected {
            break;
        }
    }
    streak
}

#[cfg(test)]
mod tests {
    use super::*;
    use chrono::Duration;

    fn days_ago(n: i64) -> String {
        (chrono::Utc::now().date_naive() - Duration::days(n)).format("%Y-%m-%d").to_string()
    }

    #[test]
    fn streak_is_zero_with_no_reading_days() {
        assert_eq!(compute_streak(&[]), 0);
    }

    #[test]
    fn streak_is_zero_if_the_most_recent_day_is_older_than_yesterday() {
        assert_eq!(compute_streak(&[days_ago(2)]), 0);
    }

    #[test]
    fn streak_counts_consecutive_days_ending_today() {
        let days = vec![days_ago(0), days_ago(1), days_ago(2)];
        assert_eq!(compute_streak(&days), 3);
    }

    #[test]
    fn streak_counts_consecutive_days_ending_yesterday() {
        // Reading happened yesterday and the day before, but not yet today —
        // the streak should still count, since "today" isn't over.
        let days = vec![days_ago(1), days_ago(2), days_ago(3)];
        assert_eq!(compute_streak(&days), 3);
    }

    #[test]
    fn streak_stops_at_the_first_gap() {
        let days = vec![days_ago(0), days_ago(1), days_ago(3)];
        assert_eq!(compute_streak(&days), 2);
    }

    #[test]
    fn extract_pdf_meta_handles_a_nonexistent_file_gracefully() {
        let meta = extract_pdf_meta(std::path::Path::new("/nonexistent/path/that/does/not/exist.pdf"));
        assert!(meta.title.is_none());
        assert!(meta.author.is_none());
        assert!(meta.page_count.is_none());
    }
}

// ---------------------------------------------------------------------
// Discovery (Google Books) — metadata-only, no downloads
// ---------------------------------------------------------------------

#[derive(serde::Deserialize)]
struct GoogleBooksResponse {
    items: Option<Vec<GoogleBookItem>>,
}

#[derive(serde::Deserialize)]
struct GoogleBookItem {
    id: String,
    #[serde(rename = "volumeInfo")]
    volume_info: GoogleVolumeInfo,
}

#[derive(serde::Deserialize, Default)]
struct GoogleVolumeInfo {
    title: Option<String>,
    authors: Option<Vec<String>>,
    description: Option<String>,
    publisher: Option<String>,
    #[serde(rename = "publishedDate")]
    published_date: Option<String>,
    #[serde(rename = "pageCount")]
    page_count: Option<i64>,
    categories: Option<Vec<String>>,
    #[serde(rename = "imageLinks")]
    image_links: Option<GoogleImageLinks>,
    #[serde(rename = "industryIdentifiers")]
    industry_identifiers: Option<Vec<GoogleIndustryId>>,
}

#[derive(serde::Deserialize)]
struct GoogleImageLinks {
    thumbnail: Option<String>,
}

#[derive(serde::Deserialize)]
struct GoogleIndustryId {
    #[serde(rename = "type")]
    id_type: String,
    identifier: String,
}

/// Searches the Google Books public volumes API for legitimate metadata —
/// title, author, description, cover art URL. Never resolves to a
/// downloadable file: spec §7 is explicit that Books must never surface
/// pirated or unauthorized PDF sources. If the API is unreachable (offline,
/// or this build's network policy doesn't allow it), returns a clear error
/// the frontend shows as "Discovery unavailable" rather than crashing or
/// pretending there were no results.
#[tauri::command]
pub async fn search_book_metadata(state: State<'_, AppState>, query: String) -> Result<Vec<DiscoveryResult>, String> {
    let trimmed = query.trim();
    if trimmed.is_empty() {
        return Ok(Vec::new());
    }

    {
        let conn = state.db.conn.lock().map_err(db_err)?;
        let cached: Option<String> = conn
            .query_row(
                "SELECT response_json FROM book_metadata_cache WHERE query = ?1 AND fetched_at > datetime('now', '-1 day')",
                params![trimmed],
                |r| r.get(0),
            )
            .optional()
            .map_err(db_err)?;
        if let Some(json) = cached {
            if let Ok(results) = serde_json::from_str::<Vec<DiscoveryResult>>(&json) {
                return Ok(results);
            }
        }
    }

    let client = reqwest::Client::new();
    let url = "https://www.googleapis.com/books/v1/volumes";
    let resp = client
        .get(url)
        .query(&[("q", trimmed), ("maxResults", "20")])
        .send()
        .await
        .map_err(|e| format!("Book discovery is unavailable right now ({e}). You can still add books manually."))?;

    if !resp.status().is_success() {
        return Err(format!(
            "Book discovery is unavailable right now (HTTP {}). You can still add books manually.",
            resp.status()
        ));
    }

    let parsed: GoogleBooksResponse = resp
        .json()
        .await
        .map_err(|e| format!("Book discovery returned an unexpected response ({e})."))?;

    let results: Vec<DiscoveryResult> = parsed
        .items
        .unwrap_or_default()
        .into_iter()
        .map(|item| {
            let vi = item.volume_info;
            let isbn = vi
                .industry_identifiers
                .unwrap_or_default()
                .into_iter()
                .find(|id| id.id_type == "ISBN_13")
                .map(|id| id.identifier);
            let publication_year = vi
                .published_date
                .as_deref()
                .and_then(|d| d.get(0..4))
                .and_then(|y| y.parse::<i64>().ok());
            DiscoveryResult {
                external_id: item.id,
                title: vi.title.unwrap_or_else(|| "Untitled".to_string()),
                author: vi.authors.map(|a| a.join(", ")),
                description: vi.description,
                publisher: vi.publisher,
                publication_year,
                isbn,
                page_count: vi.page_count,
                cover_url: vi.image_links.and_then(|l| l.thumbnail),
                genre: vi.categories.and_then(|c| c.into_iter().next()),
            }
        })
        .collect();

    if let Ok(json) = serde_json::to_string(&results) {
        let conn = state.db.conn.lock().map_err(db_err)?;
        let _ = conn.execute(
            "INSERT INTO book_metadata_cache (query, response_json, fetched_at) VALUES (?1, ?2, datetime('now'))
             ON CONFLICT (query) DO UPDATE SET response_json = excluded.response_json, fetched_at = datetime('now')",
            params![trimmed, json],
        );
    }

    Ok(results)
}

/// Adds a Want to Read entry from a discovery search result — metadata
/// only, no file. Deduplicates on `external_id` so searching and adding
/// the same book twice updates the existing row instead of creating a
/// second one.
#[tauri::command]
pub fn add_discovered_book(state: State<AppState>, result: DiscoveryResult) -> Result<BookRecord, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let existing: Option<String> = conn
        .query_row(
            "SELECT id FROM books WHERE external_id = ?1 AND source = 'google_books'",
            params![result.external_id],
            |r| r.get(0),
        )
        .optional()
        .map_err(db_err)?;
    let id = existing.unwrap_or_else(|| uuid::Uuid::new_v4().to_string());
    conn.execute(
        "INSERT INTO books (id, title, author, file_path, format, status, description, genre,
            publication_year, publisher, isbn, page_count, source, external_id)
         VALUES (?1, ?2, ?3, '', '', 'want_to_read', ?4, ?5, ?6, ?7, ?8, ?9, 'google_books', ?10)
         ON CONFLICT (id) DO UPDATE SET title = excluded.title, author = excluded.author,
            description = excluded.description, genre = excluded.genre,
            publication_year = excluded.publication_year, publisher = excluded.publisher,
            isbn = excluded.isbn, page_count = excluded.page_count, updated_at = datetime('now')",
        params![
            id, result.title, result.author, result.description, result.genre,
            result.publication_year, result.publisher, result.isbn, result.page_count, result.external_id
        ],
    )
    .map_err(db_err)?;
    drop(conn);
    get_book(state, id).map(|b| b.expect("just inserted"))
}
