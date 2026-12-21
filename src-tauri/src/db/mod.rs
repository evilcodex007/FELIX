use rusqlite::Connection;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

/// Every migration file, embedded at compile time so the binary is fully
/// self-contained — no loose .sql files to ship alongside the installer.
/// Add a new entry here (and a new numbered file in src-tauri/migrations/)
/// whenever a future phase needs schema changes; never edit an already
/// shipped migration in place.
const MIGRATIONS: &[(i64, &str)] = &[
    (1, include_str!("../../migrations/0001_init.sql")),
    (2, include_str!("../../migrations/0002_future_modules.sql")),
    (3, include_str!("../../migrations/0003_window_state_memory.sql")),
    (4, include_str!("../../migrations/0004_felix_ai.sql")),
    (5, include_str!("../../migrations/0005_lifeos.sql")),
    (6, include_str!("../../migrations/0006_books.sql")),
    (7, include_str!("../../migrations/0007_music.sql")),
];

pub struct Database {
    pub conn: Mutex<Connection>,
    pub path: PathBuf,
}

#[derive(Debug, thiserror::Error)]
pub enum DbError {
    #[error("sqlite error: {0}")]
    Sqlite(#[from] rusqlite::Error),
    #[error("io error: {0}")]
    Io(#[from] std::io::Error),
    #[error("json error: {0}")]
    Json(#[from] serde_json::Error),
}

impl Database {
    /// Opens (creating if necessary) the FELIX SQLite database under the
    /// given app-data directory and applies any migrations not yet
    /// recorded in `schema_migrations`.
    pub fn init(app_data_dir: &Path) -> Result<Self, DbError> {
        std::fs::create_dir_all(app_data_dir)?;
        let path = app_data_dir.join("felix.db");

        let mut conn = Connection::open(&path)?;
        conn.pragma_update(None, "journal_mode", "WAL")?;
        conn.pragma_update(None, "foreign_keys", "ON")?;

        run_migrations(&mut conn)?;

        Ok(Self {
            conn: Mutex::new(conn),
            path,
        })
    }

    pub fn schema_version(&self) -> i64 {
        let conn = self.conn.lock().unwrap();
        conn.query_row(
            "SELECT COALESCE(MAX(version), 0) FROM schema_migrations",
            [],
            |row| row.get(0),
        )
        .unwrap_or(0)
    }
}

pub(crate) fn run_migrations(conn: &mut Connection) -> Result<(), DbError> {
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS schema_migrations (
            version INTEGER PRIMARY KEY,
            applied_at TEXT NOT NULL DEFAULT (datetime('now'))
        );",
    )?;

    let applied: i64 = conn.query_row(
        "SELECT COALESCE(MAX(version), 0) FROM schema_migrations",
        [],
        |row| row.get(0),
    )?;

    for (version, sql) in MIGRATIONS {
        if *version <= applied {
            continue;
        }
        let tx = conn.transaction()?;
        tx.execute_batch(sql)?;
        tx.execute(
            "INSERT INTO schema_migrations (version) VALUES (?1)",
            [version],
        )?;
        tx.commit()?;
        eprintln!("[felix] applied database migration {version}");
    }

    Ok(())
}
