-- Phase 5: Books — the personal digital library ecosystem.
--
-- 0002_future_modules.sql already created a bare-bones `books`,
-- `book_progress`, `bookmarks`, `highlights` and `reading_notes` skeleton
-- for this phase (no Phase 1-4 code ever read or wrote them). Rather than
-- creating a second, parallel set of book tables, this migration extends
-- those five in place and adds the rest of the entities Books needs.
--
-- Design notes:
--   * A book's "shelf" started as a single TEXT column on `books`. The spec
--     calls for a book to live on *multiple* shelves at once (e.g. both a
--     custom "Favourites" shelf and "Currently Reading"), so shelf
--     membership moves to a proper many-to-many (`book_shelves` +
--     `book_shelf_members`). `books.status` (renamed from the old `shelf`
--     column) keeps the single authoritative reading status
--     (want_to_read / reading / completed / on_hold / dnf) that drives the
--     built-in smart shelves (All Books, Currently Reading, Want to Read,
--     Completed, On Hold) — those are computed from `status`, not stored
--     membership rows. Favourites and custom shelves are the ones that use
--     `book_shelf_members`.
--   * `highlights` is renamed in spirit (kept as the physical table, since
--     it already has FK-dependent rows in any DB that reached 0002) and
--     extended into a general-purpose annotation: a highlight has a color
--     and optional note; a pure note-without-a-highlighted-range is also
--     representable (`kind = 'note'`).
--   * A book can have a file (an imported PDF) or not (a Want to Read entry
--     with only metadata). `book_files` is a separate table — not columns
--     on `books` — so "remove the file but keep the catalog entry" and
--     "link a file to an existing metadata-only record later" are both
--     simple deletes/inserts, never destructive to the book row itself.
ALTER TABLE books RENAME COLUMN shelf TO status;
ALTER TABLE books ADD COLUMN description TEXT;
ALTER TABLE books ADD COLUMN genre TEXT;
ALTER TABLE books ADD COLUMN publication_year INTEGER;
ALTER TABLE books ADD COLUMN publisher TEXT;
ALTER TABLE books ADD COLUMN isbn TEXT;
ALTER TABLE books ADD COLUMN language TEXT;
ALTER TABLE books ADD COLUMN page_count INTEGER;
ALTER TABLE books ADD COLUMN rating INTEGER;
ALTER TABLE books ADD COLUMN favorite INTEGER NOT NULL DEFAULT 0;
ALTER TABLE books ADD COLUMN notes TEXT;
ALTER TABLE books ADD COLUMN source TEXT NOT NULL DEFAULT 'manual'; -- 'manual' | 'import' | 'google_books'
ALTER TABLE books ADD COLUMN external_id TEXT; -- e.g. Google Books volume id, for later re-sync / dedupe
ALTER TABLE books ADD COLUMN started_at TEXT;
ALTER TABLE books ADD COLUMN completed_at TEXT;
ALTER TABLE books ADD COLUMN updated_at TEXT NOT NULL DEFAULT (datetime('now'));

-- `file_path` and `format` are no longer required (a Want to Read record
-- may have neither). SQLite can't drop NOT NULL in place; the practical
-- effect is identical since every future insert goes through the new
-- `book_files` table below for the actual file, so `books.file_path`
-- becomes legacy/unused rather than something new code writes to.

CREATE TABLE IF NOT EXISTS book_files (
    book_id TEXT PRIMARY KEY REFERENCES books (id) ON DELETE CASCADE,
    file_path TEXT NOT NULL,       -- absolute path inside the FELIX app-data books directory
    original_name TEXT NOT NULL,
    file_hash TEXT NOT NULL,       -- sha256, used for duplicate-import detection
    file_size_bytes INTEGER NOT NULL,
    format TEXT NOT NULL DEFAULT 'pdf',
    cover_path TEXT,
    missing INTEGER NOT NULL DEFAULT 0, -- set true if the file is found absent at startup, instead of silently dropping the record
    imported_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_book_files_hash ON book_files (file_hash);

ALTER TABLE book_progress ADD COLUMN zoom REAL;
ALTER TABLE book_progress ADD COLUMN fit_mode TEXT NOT NULL DEFAULT 'fit-width';
ALTER TABLE book_progress ADD COLUMN scroll_mode TEXT NOT NULL DEFAULT 'single';
ALTER TABLE book_progress ADD COLUMN reading_mode TEXT NOT NULL DEFAULT 'theme'; -- 'theme' | 'light' | 'dark' | 'warm' | 'sepia'

CREATE TABLE IF NOT EXISTS book_shelves (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    color TEXT,
    icon TEXT,
    is_system INTEGER NOT NULL DEFAULT 0, -- Favourites ships as a system shelf, seeded below
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS book_shelf_members (
    shelf_id TEXT NOT NULL REFERENCES book_shelves (id) ON DELETE CASCADE,
    book_id TEXT NOT NULL REFERENCES books (id) ON DELETE CASCADE,
    added_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (shelf_id, book_id)
);

INSERT INTO book_shelves (id, name, icon, is_system, sort_order)
VALUES ('favourites', 'Favourites', 'heart', 1, 0);

-- `highlights` already existed from 0002; extend rather than replace so any
-- rows created in a DB that only ever ran 0002 are preserved.
ALTER TABLE highlights ADD COLUMN kind TEXT NOT NULL DEFAULT 'highlight'; -- 'highlight' | 'note'
ALTER TABLE highlights ADD COLUMN note TEXT;
ALTER TABLE highlights ADD COLUMN selection_text TEXT;
ALTER TABLE highlights ADD COLUMN updated_at TEXT NOT NULL DEFAULT (datetime('now'));

ALTER TABLE bookmarks ADD COLUMN updated_at TEXT NOT NULL DEFAULT (datetime('now'));

CREATE TABLE IF NOT EXISTS reading_sessions (
    id TEXT PRIMARY KEY,
    book_id TEXT NOT NULL REFERENCES books (id) ON DELETE CASCADE,
    started_at TEXT NOT NULL,
    ended_at TEXT,
    pages_read INTEGER NOT NULL DEFAULT 0,
    start_page INTEGER,
    end_page INTEGER,
    duration_seconds INTEGER NOT NULL DEFAULT 0,
    manual INTEGER NOT NULL DEFAULT 0, -- true if the user logged this by hand rather than the reader tracking it
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_reading_sessions_book ON reading_sessions (book_id);
CREATE INDEX IF NOT EXISTS idx_reading_sessions_started ON reading_sessions (started_at);

CREATE TABLE IF NOT EXISTS reading_goals (
    id TEXT PRIMARY KEY,
    period TEXT NOT NULL,           -- 'daily' | 'monthly' | 'annual'
    metric TEXT NOT NULL,           -- 'books' | 'pages' | 'minutes'
    target INTEGER NOT NULL,
    year INTEGER NOT NULL,
    month INTEGER,                  -- NULL unless period = 'monthly'
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (period, metric, year, month)
);

-- reading_notes already existed from 0002 (page, content, created_at);
-- the reading journal needs more structure (title, mood/tags, linking a
-- quote vs. a reflection, favourite flag) — extend rather than duplicate.
ALTER TABLE reading_notes ADD COLUMN title TEXT;
ALTER TABLE reading_notes ADD COLUMN entry_type TEXT NOT NULL DEFAULT 'reflection'; -- 'reflection' | 'quote' | 'review'
ALTER TABLE reading_notes ADD COLUMN tags TEXT NOT NULL DEFAULT '[]'; -- JSON string array
ALTER TABLE reading_notes ADD COLUMN favorite INTEGER NOT NULL DEFAULT 0;
ALTER TABLE reading_notes ADD COLUMN entry_date TEXT NOT NULL DEFAULT (date('now'));
ALTER TABLE reading_notes ADD COLUMN updated_at TEXT NOT NULL DEFAULT (datetime('now'));

CREATE TABLE IF NOT EXISTS book_reviews (
    book_id TEXT PRIMARY KEY REFERENCES books (id) ON DELETE CASCADE,
    rating INTEGER,
    body TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS book_tags (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS book_tag_assignments (
    book_id TEXT NOT NULL REFERENCES books (id) ON DELETE CASCADE,
    tag_id TEXT NOT NULL REFERENCES book_tags (id) ON DELETE CASCADE,
    PRIMARY KEY (book_id, tag_id)
);

-- Cache of external metadata lookups (Google Books), keyed by the query
-- string, so repeated searches for the same title don't re-hit the network
-- and so discovery still shows *something* useful if the API is briefly
-- unreachable right after a successful search.
CREATE TABLE IF NOT EXISTS book_metadata_cache (
    query TEXT PRIMARY KEY,
    provider TEXT NOT NULL DEFAULT 'google_books',
    response_json TEXT NOT NULL,
    fetched_at TEXT NOT NULL DEFAULT (datetime('now'))
);
