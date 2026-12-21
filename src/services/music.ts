import { invoke } from "@tauri-apps/api/core";

/**
 * Thin, typed wrapper around every Phase 6 (Music) Tauri command —
 * following the same one-function-per-command pattern as `books.ts`.
 * No component calls `invoke` directly; everything about the filesystem
 * and the database stays behind the Rust backend.
 */

export interface TrackRecord {
  id: string;
  title: string;
  artist: string | null;
  album: string | null;
  filePath: string;
  durationSeconds: number | null;
  artworkPath: string | null;
  trackNo: number | null;
  year: number | null;
  genre: string | null;
  favorite: boolean;
  playCount: number;
  fileSizeBytes: number | null;
  addedAt: string;
  missing: boolean;
}

export interface ImportTrackResult {
  originalName: string;
  outcome: "imported" | "duplicate" | "error";
  track: TrackRecord | null;
  error: string | null;
}

export interface PlaylistRecord {
  id: string;
  name: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  trackIds: string[];
}

export async function listTracks(): Promise<TrackRecord[]> {
  return invoke<TrackRecord[]>("list_tracks");
}
export async function deleteTrack(id: string): Promise<void> {
  return invoke("delete_track", { id });
}
export async function setTrackFavorite(id: string, favorite: boolean): Promise<void> {
  return invoke("set_track_favorite", { id, favorite });
}
export async function recordTrackPlayed(id: string): Promise<void> {
  return invoke("record_track_played", { id });
}
export async function importTracks(paths: string[]): Promise<ImportTrackResult[]> {
  return invoke<ImportTrackResult[]>("import_tracks", { paths });
}

export async function listPlaylists(): Promise<PlaylistRecord[]> {
  return invoke<PlaylistRecord[]>("list_playlists");
}
export async function savePlaylist(input: {
  id?: string | null;
  name: string;
  description?: string | null;
}): Promise<PlaylistRecord> {
  return invoke<PlaylistRecord>("save_playlist", {
    id: input.id ?? null,
    name: input.name,
    description: input.description ?? null,
  });
}
export async function deletePlaylist(id: string): Promise<void> {
  return invoke("delete_playlist", { id });
}
export async function setPlaylistTracks(playlistId: string, trackIds: string[]): Promise<void> {
  return invoke("set_playlist_tracks", { playlistId, trackIds });
}
