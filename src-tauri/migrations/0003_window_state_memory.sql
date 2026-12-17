-- Phase 2 fix: Phase 1 deleted a window's row from window_states the
-- instant it was closed, so reopening an app always re-cascaded a fresh
-- position instead of remembering where the user last put it. Add
-- is_open so a closed window's last rect can be kept around (for reuse
-- next time that app opens) without it being treated as still-open when
-- the desktop restores its layout on startup.
ALTER TABLE window_states ADD COLUMN is_open INTEGER NOT NULL DEFAULT 1;
