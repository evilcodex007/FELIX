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
];
```

**Rule: never edit a migration that has shipped.** Add a new numbered
file and a new entry in `MIGRATIONS` instead — this is what makes
`get_db_info`'s `schemaVersion` (visible in Settings → About) meaningful
across upgrades.

Verified in this build: a fresh run applies both migrations and creates
all 37 tables (see `docs/WINDOWS_BUILD.md`'s verification log).

## 0001_init.sql — Phase 1 (active)

| Table | Purpose |
|---|---|
| `schema_migrations` | Tracks which migrations have been applied (created by the runner itself, not a migration file). |
| `settings` | Single-row (`id = 1`) table; `data` is the JSON-encoded `AppSettings`. Simpler than one column per setting, and matches the TS/Rust `AppSettings` struct exactly — see Rust's `src-tauri/src/types.rs` and TS's `src/types/index.ts`. |
| `window_states` | One row per open floating window (`instance_id` PK), used to restore the desktop's layout after a restart. |
| `themes` | For *user-created custom themes* (spec section 8, "Custom User Themes") — unused by Phase 1's built-in themes, which live in code (`src/themes/`), not the DB. |
| `desktop_layouts` | Named, saveable full-desktop layout snapshots (future: "save my study layout", "save my music layout"). |
| `widgets` | Per-widget position/config, for when the widget system grows beyond the single hardcoded Clock widget Phase 1 ships (currently persisted to `localStorage` instead — see `src/widgets/WidgetLayer.tsx`'s comment for why, and this table for where it moves to). |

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
