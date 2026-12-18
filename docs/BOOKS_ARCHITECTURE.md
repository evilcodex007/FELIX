# BOOKS — Architecture

## Data flow

```
PdfReader / sections/*.tsx
        │  (user action)
        ▼
src/stores/booksStore.ts   — optimistic local update, then await
        │
        ▼
src/services/books.ts      — typed invoke("<command>", { ... })
        │
        ▼ (Tauri IPC)
src-tauri/src/commands/books.rs  — one #[tauri::command] per action,
        │                          rusqlite against the shared AppState
        │                          connection (Mutex<Connection>)
        ▼
SQLite (felix.db) — books, book_shelves, reading_sessions,
                     reading_goals, reading_notes
```

Every mutation in `booksStore.ts` follows the same pattern used
throughout FELIX: update the in-memory zustand state first (so the UI
reflects the change immediately with no spinner), then `await` the
backend call. A failed backend call does not currently roll the
optimistic update back — this matches the LifeOS/FELIX-AI stores' existing
behavior and is a known, pre-existing pattern in this codebase, not
something introduced in this phase.

## PDF rendering and the reader

`reader/PdfReader.tsx` renders pages with `pdfjs-dist`, loading the PDF
by its on-disk path (`books/<uuid>.pdf` under the app data directory) via
a Tauri `convertFileSrc` asset URL rather than reading bytes into memory
up front, so large PDFs don't need to be fully loaded before the first
page paints.

Page text layers are built with pdf.js's `TextLayer` API. Two consumers
read the same text layer:

- **Selection → highlight**: a native `selectionchange` listener detects
  a non-collapsed selection inside the page's text layer, computes the
  selection's bounding rects for the floating toolbar, and on a color
  choice wraps the selected DOM range's text nodes in `<mark
  data-highlight-id>` elements. The highlight (page, color, excerpt,
  id) is persisted via `save_book_highlight` and reloaded on next open.
- **Search** (`textHighlight.ts`): iterates every page's cached text
  content, matches the query case-insensitively, and returns
  `{ page, snippet, matchIndex }` results used for the search sidebar and
  jump-to-page navigation. If a page's text layer is empty (see
  `docs/BOOKS.md`'s "Honest text highlighting"), that page is skipped and
  recorded as not-searchable, which is what drives the limitation banner.

## PDF import pipeline (Rust)

`import_pdf` (in `commands/books.rs`):

1. Reads the source file's bytes.
2. Computes a SHA-256 hash of the bytes.
3. Queries `books` for an existing row with the same hash; if found,
   returns a "duplicate" result instead of importing again.
4. Parses the PDF with `lopdf`, pulling `Title`/`Author` from the
   document's Info dictionary when present.
5. Copies the file into the app data directory as `books/<uuid>.pdf`
   (the UUID, not the original filename, so two files with the same name
   from different folders never collide).
6. Inserts a `books` row with `file = "books/<uuid>.pdf"`, the extracted
   or inferred title/author, `status = "want_to_read"` by default (or
   `"reading"` if the caller requested it), and page count from lopdf's
   page tree.

Metadata extraction has a defensive fallback at every step: a PDF with no
Info dictionary, a malformed one, or a lopdf parse error never aborts the
import — it falls back to the file's name (sans extension) as the title
and an unknown-page-count state, rather than failing the import outright.
`extract_pdf_meta_handles_a_nonexistent_file_gracefully` (Rust unit test)
covers the hard failure case explicitly.

## Discovery (Google Books)

`search_book_metadata` proxies a query to the Google Books public API
(`https://www.googleapis.com/books/v1/volumes`) from the Rust side (never
from the renderer, consistent with FELIX's existing backend-mediated
network-access pattern), maps the response into the same `BookRecord`
shape the rest of the app uses, and surfaces HTTP errors (429 rate limit
included) as a typed error the frontend renders as the "unavailable right
now" empty state rather than a raw fetch failure.

## Reading sessions, streaks and statistics

A reading session is logged whenever the reader records page-turn
activity for a book (`log_reading_session`): book id, pages read, minutes
elapsed, and the date. `get_reading_stats` aggregates:

- **Books completed / pages read / time reading**: direct `SUM`/`COUNT`
  over `reading_sessions` and `books.status = 'completed'`.
- **Current streak**: counts consecutive calendar days with at least one
  session, walking backward from today (or yesterday, if today has no
  session yet) and stopping at the first gap. Covered by five Rust unit
  tests (`streak_counts_consecutive_days_ending_today`,
  `..._ending_yesterday`, `..._is_zero_if_the_most_recent_day_is_older`,
  `..._is_zero_with_no_reading_days`, `..._stops_at_the_first_gap`).
- **Books completed per month / favourite genres / frequent authors**:
  grouped aggregations over `books`; each renders its own honest empty
  state when there is no underlying data yet, rather than a zero.

## FELIX AI integration

BOOKS extends the existing Phase 3 Rust-mediated tool-calling
architecture (`src-tauri/src/ai/tools.rs`) with read/action tools scoped
to the user's library — listing books, logging a reading session,
searching the journal, and similar — following the same
permission-gated, backend-executed pattern every other FELIX AI tool
uses. No new client-side network access or bypass of the existing
permission model was introduced for BOOKS.

## Database

See `docs/DATABASE.md`'s `0006_books.sql` section for the full schema
(`books`, `book_shelves`, `book_shelf_items`, `reading_sessions`,
`reading_goals`, `reading_notes` extensions). `reading_goals` has a
`UNIQUE (period, metric, year, month)` constraint that `save_reading_goal`
relies on for its `INSERT ... ON CONFLICT ... DO UPDATE` upsert, so
setting a goal for a period/metric/year combination that already has one
updates it in place rather than creating a duplicate.
