-- Phase 6: Music Universe — local library + player.
--
-- 0002_future_modules.sql already created a bare-bones `music_tracks`,
-- `playlists`, `playlist_tracks` and `playback_history` skeleton (no
-- Phase 1-5 code ever read or wrote them, same situation Books was in
-- before 0006). This migration extends those in place rather than
-- creating a second, parallel set of tables.
--
-- Scope note: this phase ships a real local-library player (import,
-- metadata, playlists, playback history, favorites) only. Online
-- streaming integrations and the "Music Studio" songwriting tool are
-- deliberately out of scope for this migration — they need API keys and
-- ToS review this agent cannot provide, so no schema is speculatively
-- added for them (no fake/half-wired tables).

ALTER TABLE music_tracks ADD COLUMN file_hash TEXT;
ALTER TABLE music_tracks ADD COLUMN file_size_bytes INTEGER;
ALTER TABLE music_tracks ADD COLUMN track_no INTEGER;
ALTER TABLE music_tracks ADD COLUMN year INTEGER;
ALTER TABLE music_tracks ADD COLUMN genre TEXT;
ALTER TABLE music_tracks ADD COLUMN favorite INTEGER NOT NULL DEFAULT 0;
ALTER TABLE music_tracks ADD COLUMN play_count INTEGER NOT NULL DEFAULT 0;

CREATE UNIQUE INDEX IF NOT EXISTS idx_music_tracks_file_hash
    ON music_tracks (file_hash)
    WHERE file_hash IS NOT NULL;

ALTER TABLE playlists ADD COLUMN description TEXT;
ALTER TABLE playlists ADD COLUMN updated_at TEXT NOT NULL DEFAULT (datetime('now'));
