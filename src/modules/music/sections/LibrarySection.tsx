import { useMemo, useState } from "react";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { FolderOpen, Search, Heart, Trash2, ListPlus, AlertTriangle } from "lucide-react";
import { useMusicStore } from "@/stores/musicStore";
import type { TrackRecord } from "@/services/music";
import { MusicSectionHeader, MusicEmptyState, TrackArt, PrimaryButton, GhostButton, TextInput, formatDuration } from "../shared/ui";
import { AddToPlaylistMenu } from "./AddToPlaylistMenu";

type SortKey = "recent" | "title" | "artist" | "album";

export function LibrarySection() {
  const tracks = useMusicStore((s) => s.tracks);
  const importFiles = useMusicStore((s) => s.importFiles);
  const removeTrack = useMusicStore((s) => s.removeTrack);
  const setFavorite = useMusicStore((s) => s.setFavorite);
  const playTrackNow = useMusicStore((s) => s.playTrackNow);
  const playQueue = useMusicStore((s) => s.playQueue);
  const currentTrackId = useMusicStore((s) => (s.currentIndex >= 0 ? s.queue[s.currentIndex] : null));
  const isPlaying = useMusicStore((s) => s.isPlaying);
  const togglePlay = useMusicStore((s) => s.togglePlay);

  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("recent");
  const [importing, setImporting] = useState(false);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [menuTrack, setMenuTrack] = useState<{ id: string; rect: DOMRect } | null>(null);

  const filtered = useMemo(() => {
    let list = tracks.slice();
    if (onlyFavorites) list = list.filter((t) => t.favorite);
    if (query.trim()) {
      const q = query.toLowerCase();
      list = list.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          (t.artist ?? "").toLowerCase().includes(q) ||
          (t.album ?? "").toLowerCase().includes(q) ||
          (t.genre ?? "").toLowerCase().includes(q),
      );
    }
    list.sort((a, b) => {
      switch (sort) {
        case "title":
          return a.title.localeCompare(b.title);
        case "artist":
          return (a.artist ?? "").localeCompare(b.artist ?? "");
        case "album":
          return (a.album ?? "").localeCompare(b.album ?? "");
        default:
          return b.addedAt.localeCompare(a.addedAt);
      }
    });
    return list;
  }, [tracks, query, sort, onlyFavorites]);

  async function handleImport() {
    const selected = await openDialog({
      multiple: true,
      filters: [{ name: "Audio", extensions: ["mp3", "flac", "wav", "ogg", "m4a", "aac", "opus"] }],
    });
    if (!selected) return;
    const paths = Array.isArray(selected) ? selected : [selected];
    setImporting(true);
    try {
      await importFiles(paths);
    } finally {
      setImporting(false);
    }
  }

  function handleRowClick(track: TrackRecord) {
    if (track.id === currentTrackId) {
      togglePlay();
    } else {
      playQueue(
        filtered.map((t) => t.id),
        filtered.findIndex((t) => t.id === track.id),
      );
      playTrackNow(track.id);
    }
  }

  return (
    <div className="flex flex-col gap-6 max-w-5xl">
      <MusicSectionHeader
        eyebrow="Your local collection, always yours to keep"
        title="Library"
        action={
          <PrimaryButton onClick={handleImport} disabled={importing}>
            <FolderOpen size={15} className="inline mr-1.5 -mt-0.5" />
            {importing ? "Importing…" : "Import music"}
          </PrimaryButton>
        }
      />

      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "var(--felix-text-muted)" }} />
          <TextInput
            placeholder="Search title, artist, album…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-8"
          />
        </div>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as SortKey)}
          className="felix-focus-ring text-sm rounded-lg px-2.5 py-1.5"
          style={{ background: "var(--felix-surface-alt)", border: "1px solid var(--felix-border)", color: "var(--felix-text-secondary)" }}
        >
          <option value="recent">Recently added</option>
          <option value="title">Title (A–Z)</option>
          <option value="artist">Artist</option>
          <option value="album">Album</option>
        </select>
        <GhostButton className={onlyFavorites ? "opacity-100" : "opacity-60"} onClick={() => setOnlyFavorites((v) => !v)}>
          <Heart size={13} className="inline -mt-0.5 mr-1" fill={onlyFavorites ? "var(--felix-primary)" : "none"} />
          Favourites
        </GhostButton>
      </div>

      {filtered.length === 0 ? (
        <MusicEmptyState
          title={tracks.length === 0 ? "Your library is empty" : "No tracks match this view"}
          subtitle={
            tracks.length === 0
              ? "Import local audio files (mp3, flac, wav, ogg, m4a…) to start listening."
              : "Try a different search term or turn off the favourites filter."
          }
        />
      ) : (
        <div className="flex flex-col gap-0.5">
          {filtered.map((track) => (
            <div
              key={track.id}
              className={`music-track-row ${track.id === currentTrackId ? "playing" : ""}`}
            >
              <TrackArt track={track} size={36} />
              <button className="min-w-0 text-left" onClick={() => handleRowClick(track)}>
                <div className="text-sm font-medium truncate flex items-center gap-1.5" style={{ color: "var(--felix-text-primary)" }}>
                  {track.title}
                  {track.missing && (
                    <span title="File missing from disk">
                      <AlertTriangle size={12} color="var(--felix-warning, #d99a3c)" />
                    </span>
                  )}
                </div>
                <div className="text-xs truncate" style={{ color: "var(--felix-text-muted)" }}>
                  {track.artist || "Unknown artist"}
                  {track.album ? ` · ${track.album}` : ""}
                </div>
              </button>
              <div className="text-xs" style={{ color: "var(--felix-text-muted)" }}>
                {formatDuration(track.durationSeconds)}
              </div>
              <div className="flex items-center gap-1 relative">
                <GhostButton onClick={() => setFavorite(track.id, !track.favorite)} title="Favourite">
                  <Heart size={13} fill={track.favorite ? "var(--felix-primary)" : "none"} color={track.favorite ? "var(--felix-primary)" : "currentColor"} />
                </GhostButton>
                <GhostButton
                  onClick={(e) => setMenuTrack({ id: track.id, rect: e.currentTarget.getBoundingClientRect() })}
                  title="Add to playlist"
                >
                  <ListPlus size={13} />
                </GhostButton>
                <GhostButton onClick={() => removeTrack(track.id)} title="Remove from library">
                  <Trash2 size={13} />
                </GhostButton>
              </div>
            </div>
          ))}
        </div>
      )}

      {menuTrack && (
        <AddToPlaylistMenu trackId={menuTrack.id} anchorRect={menuTrack.rect} onClose={() => setMenuTrack(null)} />
      )}
    </div>
  );
}
