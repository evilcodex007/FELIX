# FELIX — Database Schema

FELIX uses a single bundled SQLite database (via `rusqlite`'s `bundled`
feature — no system `libsqlite3` dependency, so the Windows installer
doesn't need to ship or detect a separate DLL). The file lives at the
OS-standard app-data directory for the app identifier `com.felix.desktop`
(on Windows: `%APPDATA%\com.felix.desktop\felix.db`; verified on Linux at
`$XDG_DATA_HOME/com.felix.desktop/felix.db` during development).

## Migration system

`src-tauri/src/db/mod.rs` embeds every migration file at compile time
(`include_str!`) and applies any not yet recorded in `schema_migrations`,
each inside its own transaction:

```rust
const MIGRATIONS: &[(i64, &str)] = &[
    (1, include_str!("../../migrations/0001_init.sql")),
    (2, include_str!("../../migrations/0002_future_modules.sql")),
    (3, include_str!("../../migrations/0003_window_state_memory.sql")),
    (4, include_str!("../../migrations/0004_felix_ai.sql")),
    (5, include_str!("../../migrations/0005_lifeos.sql")),
];
```

**Rule: never edit a migration that has shipped.** Add a new numbered
file and a new entry in `MIGRATIONS` instead — this is what makes
`get_db_info`'s `schemaVersion` (visible in Settings → About) meaningful
across upgrades.

Verified in this build: a fresh run applies all five migrations and
creates every table (see `docs/WINDOWS_BUILD.md`'s verification log).

## 0001_init.sql — Phase 1 (active)

| Table | Purpose |
|---|---|
| `schema_migrations` | Tracks which migrations have been applied (created by the runner itself, not a migration file). |
| `settings` | Single-row (`id = 1`) table; `data` is the JSON-encoded `AppSettings`. Simpler than one column per setting, and matches the TS/Rust `AppSettings` struct exactly — see Rust's `src-tauri/src/types.rs` and TS's `src/types/index.ts`. |
| `window_states` | One row per floating window instance (`instance_id` PK), used to restore the desktop's layout after a restart and (Phase 2) to remember a closed window's last rect — see `is_open` below. |
| `themes` | For *user-created custom themes* (spec section 8, "Custom User Themes") — unused by Phase 1's built-in themes, which live in code (`src/themes/`), not the DB. |
| `desktop_layouts` | Named, saveable full-desktop layout snapshots (future: "save my study layout", "save my music layout"). |
| `widgets` | Per-widget position/size/config/visibility (Phase 2: actually used — see `src-tauri/src/commands/widgets.rs` and `src/widgets/widgetStore.ts`; Phase 1 persisted its single Clock widget to `localStorage` instead). |

## 0003_window_state_memory.sql — Phase 2 (active)

Adds `window_states.is_open INTEGER NOT NULL DEFAULT 1`. Phase 1 deleted
a window's row the instant it was closed, so reopening an app always
re-cascaded a fresh position. Phase 2 instead sets `is_open = 0` on close
(`close_window_state` command) and keeps the row, so its rect can seed
the next open (`get_closed_window_rects`, one row per `app_id`: its most
recently closed rect). `get_window_states` — used to restore the desktop
layout on startup — filters `WHERE is_open = 1`, so a closed app's
preserved row never makes it reappear after a restart.

## 0002_future_modules.sql — forward-compatible schema

Every table a later phase's spec section calls for, created now so
those phases are additive (new commands + possibly an `ALTER TABLE`
migration) rather than a foundation rewrite. **No Phase 1 code reads or
writes any table in this file.**

| Table | Spec section / future phase |
|---|---|
| `tasks`, `subtasks` | Planner — Phase 5 |
| `calendar_events` | Planner — Phase 5 |
| `reminders` | Wellness/Planner reminders — Phase 5 |
| `habits`, `habit_logs` | Habit tracking — Phase 5 |
| `water_logs`, `workout_logs`, `skincare_routines` | Wellness — Phase 5 |
| `journal_entries` | Planner journal — Phase 5 |
| `books`, `book_progress`, `bookmarks`, `highlights`, `reading_notes` | Books — Phase 6 |
| `music_tracks`, `playlists`, `playlist_tracks`, `playback_history` | Music — Phase 6 |
| `study_subjects`, `study_notes`, `flashcards` | Study Studio — Phase 9 |
| `projects`, `creative_documents` | Creative Studio — Phase 9 |
| `ai_conversations`, `ai_messages`, `ai_memories` | FELIX AI — Phase 7 |
| `ai_personas`, `persona_conversations` | Stray Kids AI universe — Phase 8 |
| `achievements` | Arcade / cross-module achievements — Phase 9 |

All tables use `TEXT` primary keys (UUIDs, generated client- or
server-side) except pure log tables (`habit_logs`, `water_logs`,
`workout_logs`, `playback_history`), which use `INTEGER AUTOINCREMENT`
since they're append-only and never referenced by other rows. Foreign
keys use `ON DELETE CASCADE` where a child row is meaningless without its
parent (e.g. `subtasks` without their `task`).

## 0004_felix_ai.sql — Phase 3 (active)

Extends the `ai_conversations`/`ai_messages`/`ai_memories` tables created
(but unused) by `0002_future_modules.sql`, and adds new tables. Full
design rationale in `docs/FELIX_AI.md`; schema summary:

| Table | Purpose |
|---|---|
| `ai_provider_configs` | Non-secret provider config: kind (`openai-compatible` / `anthropic-compatible`), label, endpoint, model, temperature, max tokens, streaming flag, `has_credential` (the key itself lives in the OS credential store, never here), `is_active`. |
| `ai_personality_profiles` | Named personality profiles: 8 trait sliders (0–1), a style preset, optional preferred name, `is_active`. |
| `ai_conversations` (extended) | `+pinned`, `+archived`, `+personality_profile_id`, `+summary` (rolling summary of older turns once a conversation exceeds 30 messages). |
| `ai_messages` (extended) | `+status` (`streaming`/`complete`/`error`/`cancelled`), `+error_message`, `+provider_id`, `+model`. |
| `ai_memories` (extended) | `+last_accessed_at`, `+confidence`, `+pinned`, `+sensitive` (requires explicit consent before use/retrieval), `+embedding` (JSON float array, nullable). |
| `ai_tool_permissions` | One row per tool id: `enabled`, `requires_confirmation`. |
| `ai_tool_executions` | Audit log of every tool call attempt: arguments, result, status (`pending`/`confirmed`/`denied`/`succeeded`/`failed`), error. |
| `ai_voice_preferences` | Single-row (`id = 1`) table: STT/TTS enabled, selected voice, speech rate, push-to-talk. |
| `ai_attachments` | Metadata for files attached to a conversation (name, type, size) — the files themselves are not duplicated into SQLite. |

As with every other table in this database, **no table above ever stores
an API key** — `ai_provider_configs.has_credential` is a boolean; the key
lives in `src-tauri/src/ai/credentials.rs`'s OS-credential-store (or
encrypted-file-fallback) path, entirely outside this file.

## 0005_lifeos.sql — Phase 4 (active)

Extends the tables `0002_future_modules.sql` already created for the
Planner/Wellness spec sections (`tasks`, `calendar_events`, `reminders`,
`habits`, `habit_logs`, `water_logs`, `workout_logs`,
`skincare_routines`, `journal_entries`) with the columns LIFEOS actually
needs, and adds the tables that section didn't anticipate. Full design
rationale in `docs/LIFEOS.md` and `docs/CALENDAR_ARCHITECTURE.md`;
schema summary:

| Table | Purpose |
|---|---|
| `tasks` (extended) | `+due_time`, `+notes`, `+reminder_minutes_before`, `+completed_at`, `+sort_order` (manual drag-reorder). `+updated_at`/`+created_at` already existed from Phase 1. |
| `calendar_events` (extended) | `+location`, `+timezone` (default `'system'`), `+reminder_minutes_before`, `+updated_at`. Recurrence is **not** a separate table — see `docs/CALENDAR_ARCHITECTURE.md` for why a JSON rule column on the event row itself was chosen instead. |
| `habits` (extended) | `+schedule_type` (`daily`/`weekdays`/`times_per_week`/`custom_days`, default `'daily'`), `+schedule_days` (JSON weekday array), `+times_per_week`, `+color`, `+icon`, `+notes`, `+archived`, `+paused`, `+sort_order`. Schedule fields live directly on the habit row rather than a separate schedule table — see `docs/LIFEOS.md`. |
| `workout_logs` (extended) | `+category` (default `'custom'`), `+notes`. |
| `skincare_routines` (extended) | `+archived`, `+sort_order`. |
| `skincare_steps` | One row per step in a routine (product name, order) — new table; a routine's steps are a genuine one-to-many, unlike a habit's schedule. |
| `routine_completions` | One row per `(routine_id, completed_date)` (`UNIQUE` constraint — upserted, not append-only) recording which step ids were checked off that day. |
| `study_subjects` (extended) | `+exam_date`, `+archived`, `+sort_order`. |
| `study_topics` | Topics/units within a subject, each with a completion flag — feeds the "which subject needs attention" heuristic in the Study Planner. |
| `study_sessions` | Append-only log of focus sessions (Pomodoro or manual), linked to an optional subject/topic. |
| `assignments` | Due work tracked separately from `tasks`, since an assignment has subject/status fields a generic task doesn't. |
| `reminders` (extended) | `+kind` (`one_time`/`recurring`, default `'one_time'`), `+fire_at`, `+recurrence_rule` (JSON, same shape as calendar recurrence), `+category` (default `'general'`), `+linked_type`/`+linked_id` (optional task/event/habit this reminder is about), `+next_fire_at` (what the scheduler actually polls), `+timezone` (default `'system'`), `+body`, `+updated_at`. |
| `notification_history` | Every real desktop notification FELIX has fired. `dedupe_key TEXT UNIQUE` is the whole restart-safety mechanism — see `docs/REMINDER_ENGINE.md`. |
| `productivity_goals` | Daily/weekly/monthly/yearly freeform goals (used by the Yearly Planner's "Yearly goals" card and the dashboard's "Weekly Goals" widget). |
| `lifeos_settings` | Single-row (`id = 1`) table: water target/serving sizes, exercise weekly goal, quiet hours, Pomodoro durations, dashboard widget order/visibility, journal-AI-context opt-in. Same "one JSON-ish row" pattern as `settings`, for the same reason (trivial to extend without a migration per field). |
| `journal_entries` (extended) | `+title`, `+tags` (JSON array, default `'[]'`), `+favorite`. `+updated_at` already existed from Phase 1. |

As with `0004_felix_ai.sql`, this migration was validated by chain-applying
all five `.sql` files in order against a fresh temp database (`sqlite3`
wasn't available in this container, so this was done via Python's
`sqlite3` module) before being wired into `main.rs` — the first attempt
caught a real bug (`tasks` and `journal_entries` already had
`updated_at` from `0002_future_modules.sql`; the redundant `ALTER TABLE
... ADD COLUMN updated_at` lines were removed before the second,
successful run).

## 0006_books.sql — Phase 5 (active)

Extends the bare `books`/`book_progress`/`bookmarks`/`highlights`/
`reading_notes` skeleton `0002_future_modules.sql` created (never read or
written by Phase 1–4 code) rather than creating a second, parallel set of
book tables. Full design rationale in `docs/BOOKS.md` and
`docs/BOOKS_ARCHITECTURE.md`; schema summary:

| Table | Purpose |
|---|---|
| `books` (extended) | `shelf` renamed to `status` (`want_to_read`/`reading`/`completed`/`on_hold`/`dnf` — the single authoritative value the built-in smart shelves are computed from). Adds `description`, `genre`, `publication_year`, `publisher`, `isbn`, `language`, `page_count`, `rating`, `favorite`, `notes`, `source` (`manual`/`import`/`google_books`), `external_id` (Google Books volume id, for dedupe), `started_at`, `completed_at`, `updated_at`. |
| `book_files` | A book's actual file (path, original name, sha256 hash for duplicate-import detection, size, format, cover path, `missing` flag). Separate from `books` so a Want-to-Read metadata-only entry simply has no row here — see `docs/BOOKS.md`'s "Want-to-Read vs. owned" section. |
| `book_progress` (extended) | `+zoom`, `+fit_mode` (default `fit-width`), `+scroll_mode`, `+reading_mode` (`theme`/`light`/`dark`/`warm`/`sepia`) — reader preferences, remembered per book. |
| `book_shelves` / `book_shelf_members` | Proper many-to-many: a book can live on multiple custom shelves at once (the spec's requirement), unlike the single `status` value. `Favourites` ships as a seeded system shelf (`is_system = 1`). |
| `highlights` (extended) | `+kind` (`highlight`/`note` — a pure note-without-a-highlighted-range is representable), `+note`, `+selection_text`, `+updated_at`. |
| `bookmarks` (extended) | `+updated_at`. |
| `reading_sessions` | Append-only log (start/end time, pages read, start/end page, duration, `manual` flag for hand-logged vs. reader-tracked) — the basis for every honest statistic in `docs/BOOKS.md`. |
| `reading_goals` | `period`/`metric`/`target`/`year`/`month`, `UNIQUE (period, metric, year, month)` — the constraint `save_reading_goal`'s `INSERT ... ON CONFLICT` upsert depends on. |
| `reading_notes` (extended) | `+title`, `+entry_type` (`reflection`/`quote`/`review`), `+tags` (JSON array), `+favorite`, `+entry_date`, `+updated_at` — the reading journal. |
| `book_reviews` | A book's own rating/review text, separate from journal entries (a review is about the book as a whole, not tied to a reading date the way a journal entry is). |

As with `0005_lifeos.sql`, this migration was validated by chain-applying
all six `.sql` files in order against a fresh temp database (via Python's
`sqlite3` module, since no `sqlite3` CLI is installed in this container)
before being wired into `main.rs`.

## Rust ↔ TypeScript type parity

`AppSettings` and `PersistedWindowState` are defined once on each side and
kept in sync by convention (not code generation, at this phase):

- Rust: `src-tauri/src/types.rs` — `#[serde(rename_all = "camelCase")]`
- TypeScript: `src/types/index.ts`

Tauri's command macro also converts a Rust snake_case parameter name to
camelCase for the JS `invoke()` call automatically (e.g. Rust's
`theme_id: String` parameter is called as `invoke("set_active_theme", {
themeId })`). Every command in `src/services/db.ts` follows this
convention — see that file if adding a new command.
