import { create } from "zustand";
import * as music from "@/services/music";
import type { ImportTrackResult, PlaylistRecord, TrackRecord } from "@/services/music";

function replaceById<T extends { id: string }>(list: T[], item: T): T[] {
  const idx = list.findIndex((x) => x.id === item.id);
  if (idx === -1) return [item, ...list];
  const next = list.slice();
  next[idx] = item;
  return next;
}

type RepeatMode = "off" | "all" | "one";

/**
 * The single real `<audio>` element used for playback, owned by
 * `GlobalMusicAudio` (mounted once at the desktop root — see Desktop.tsx)
 * so playback survives closing the Music module window. Held outside
 * Zustand state (a DOM node isn't meaningful app state to serialize or
 * diff) but reachable from anywhere that needs to act on it imperatively,
 * such as `seekTo` below.
 */
let audioEl: HTMLAudioElement | null = null;
export function bindMusicAudioElement(el: HTMLAudioElement | null) {
  audioEl = el;
}

interface MusicState {
  loaded: boolean;
  tracks: TrackRecord[];
  playlists: PlaylistRecord[];

  // Player
  queue: string[]; // track ids, in play order
  currentIndex: number; // index into queue, -1 = nothing loaded
  isPlaying: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  volume: number;
  /** Live playback position, kept in sync by GlobalMusicAudio's onTimeUpdate
   * so any UI (the Music module's player bar, the desktop widget) reflects
   * the one real audio element rather than guessing. */
  currentTime: number;
  duration: number;

  hydrate: () => Promise<void>;
  importFiles: (paths: string[]) => Promise<ImportTrackResult[]>;
  removeTrack: (id: string) => Promise<void>;
  setFavorite: (id: string, favorite: boolean) => Promise<void>;
  recordPlayed: (id: string) => Promise<void>;

  upsertPlaylist: (input: { id?: string | null; name: string; description?: string | null }) => Promise<PlaylistRecord>;
  removePlaylist: (id: string) => Promise<void>;
  setPlaylistTracks: (playlistId: string, trackIds: string[]) => Promise<void>;
  addToPlaylist: (playlistId: string, trackId: string) => Promise<void>;
  removeFromPlaylist: (playlistId: string, trackId: string) => Promise<void>;

  playQueue: (trackIds: string[], startIndex?: number) => void;
  playTrackNow: (trackId: string) => void;
  togglePlay: () => void;
  setPlaying: (playing: boolean) => void;
  next: () => void;
  prev: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  setVolume: (v: number) => void;
  setPlaybackPosition: (currentTime: number, duration: number) => void;
  seekTo: (time: number) => void;
}

export const useMusicStore = create<MusicState>((set, get) => ({
  loaded: false,
  tracks: [],
  playlists: [],

  queue: [],
  currentIndex: -1,
  isPlaying: false,
  shuffle: false,
  repeat: "off",
  volume: Number(localStorage.getItem("felix.music.volume") ?? "0.8"),
  currentTime: 0,
  duration: 0,

  hydrate: async () => {
    try {
      const [tracks, playlists] = await Promise.all([music.listTracks(), music.listPlaylists()]);
      set({ tracks, playlists, loaded: true });
    } catch (err) {
      console.error("Failed to hydrate Music store", err);
      set({ loaded: true });
    }
  },

  importFiles: async (paths) => {
    const results = await music.importTracks(paths);
    const imported = results.map((r) => r.track).filter((t): t is TrackRecord => !!t);
    if (imported.length > 0) {
      let next = get().tracks;
      for (const t of imported) next = replaceById(next, t);
      set({ tracks: next });
    }
    return results;
  },

  removeTrack: async (id) => {
    set({
      tracks: get().tracks.filter((t) => t.id !== id),
      queue: get().queue.filter((qid) => qid !== id),
    });
    await music.deleteTrack(id);
  },

  setFavorite: async (id, favorite) => {
    set({ tracks: get().tracks.map((t) => (t.id === id ? { ...t, favorite } : t)) });
    await music.setTrackFavorite(id, favorite);
  },

  recordPlayed: async (id) => {
    set({ tracks: get().tracks.map((t) => (t.id === id ? { ...t, playCount: t.playCount + 1 } : t)) });
    await music.recordTrackPlayed(id);
  },

  upsertPlaylist: async (input) => {
    const saved = await music.savePlaylist(input);
    set({ playlists: replaceById(get().playlists, saved) });
    return saved;
  },
  removePlaylist: async (id) => {
    set({ playlists: get().playlists.filter((p) => p.id !== id) });
    await music.deletePlaylist(id);
  },
  setPlaylistTracks: async (playlistId, trackIds) => {
    set({
      playlists: get().playlists.map((p) => (p.id === playlistId ? { ...p, trackIds } : p)),
    });
    await music.setPlaylistTracks(playlistId, trackIds);
  },
  addToPlaylist: async (playlistId, trackId) => {
    const playlist = get().playlists.find((p) => p.id === playlistId);
    if (!playlist || playlist.trackIds.includes(trackId)) return;
    await get().setPlaylistTracks(playlistId, [...playlist.trackIds, trackId]);
  },
  removeFromPlaylist: async (playlistId, trackId) => {
    const playlist = get().playlists.find((p) => p.id === playlistId);
    if (!playlist) return;
    await get().setPlaylistTracks(
      playlistId,
      playlist.trackIds.filter((id) => id !== trackId),
    );
  },

  playQueue: (trackIds, startIndex = 0) => {
    set({ queue: trackIds, currentIndex: startIndex, isPlaying: trackIds.length > 0 });
  },
  playTrackNow: (trackId) => {
    const { tracks } = get();
    const idx = tracks.findIndex((t) => t.id === trackId);
    if (idx === -1) return;
    set({ queue: tracks.map((t) => t.id), currentIndex: tracks.findIndex((t) => t.id === trackId), isPlaying: true });
    void idx;
  },
  togglePlay: () => set((s) => ({ isPlaying: s.currentIndex >= 0 ? !s.isPlaying : false })),
  setPlaying: (playing) => set({ isPlaying: playing }),
  next: () => {
    const { queue, currentIndex, shuffle, repeat } = get();
    if (queue.length === 0) return;
    if (shuffle) {
      const idx = queue.length === 1 ? 0 : Math.floor(Math.random() * queue.length);
      set({ currentIndex: idx, isPlaying: true });
      return;
    }
    const nextIdx = currentIndex + 1;
    if (nextIdx < queue.length) {
      set({ currentIndex: nextIdx, isPlaying: true });
    } else if (repeat === "all") {
      set({ currentIndex: 0, isPlaying: true });
    } else {
      set({ isPlaying: false });
    }
  },
  prev: () => {
    const { queue, currentIndex } = get();
    if (queue.length === 0) return;
    const prevIdx = currentIndex - 1;
    set({ currentIndex: prevIdx >= 0 ? prevIdx : 0, isPlaying: true });
  },
  toggleShuffle: () => set((s) => ({ shuffle: !s.shuffle })),
  cycleRepeat: () =>
    set((s) => ({ repeat: s.repeat === "off" ? "all" : s.repeat === "all" ? "one" : "off" })),
  setVolume: (v) => {
    localStorage.setItem("felix.music.volume", String(v));
    set({ volume: v });
  },
  setPlaybackPosition: (currentTime, duration) => set({ currentTime, duration }),
  seekTo: (time) => {
    if (audioEl) audioEl.currentTime = time;
    set({ currentTime: time });
  },
}));
