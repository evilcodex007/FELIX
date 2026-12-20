import { useState } from "react";
import { Plus, Trash2, Play, ListMusic } from "lucide-react";
import { useMusicStore } from "@/stores/musicStore";
import {
  MusicSectionHeader,
  MusicEmptyState,
  MusicSurface,
  TrackArt,
  PrimaryButton,
  GhostButton,
  Modal,
  FieldLabel,
  TextInput,
  formatDuration,
} from "../shared/ui";

export function PlaylistsSection() {
  const playlists = useMusicStore((s) => s.playlists);
  const tracks = useMusicStore((s) => s.tracks);
  const upsertPlaylist = useMusicStore((s) => s.upsertPlaylist);
  const removePlaylist = useMusicStore((s) => s.removePlaylist);
  const removeFromPlaylist = useMusicStore((s) => s.removeFromPlaylist);
  const playQueue = useMusicStore((s) => s.playQueue);
  const setPlaying = useMusicStore((s) => s.setPlaying);

  const [activeId, setActiveId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");

  const active = playlists.find((p) => p.id === activeId) ?? null;
  const activeTracks = active ? active.trackIds.map((id) => tracks.find((t) => t.id === id)).filter((t): t is NonNullable<typeof t> => !!t) : [];

  if (active) {
    return (
      <div className="flex flex-col gap-6 max-w-5xl">
        <MusicSectionHeader
          eyebrow="Playlist"
          title={active.name}
          subtitle={`${activeTracks.length} track${activeTracks.length === 1 ? "" : "s"}`}
          action={
            <div className="flex gap-2">
              <PrimaryButton
                disabled={activeTracks.length === 0}
                onClick={() => {
                  playQueue(activeTracks.map((t) => t.id), 0);
                  setPlaying(true);
                }}
              >
                <Play size={14} className="inline mr-1.5 -mt-0.5" />
                Play all
              </PrimaryButton>
              <GhostButton onClick={() => setActiveId(null)}>Back</GhostButton>
            </div>
          }
        />
        {activeTracks.length === 0 ? (
          <MusicEmptyState title="This playlist is empty" subtitle="Add tracks from the Library with the playlist icon on any track." />
        ) : (
          <div className="flex flex-col gap-0.5">
            {activeTracks.map((track) => (
              <div key={track.id} className="music-track-row">
                <TrackArt track={track} size={36} />
                <button
                  className="min-w-0 text-left"
                  onClick={() => {
                    playQueue(
                      activeTracks.map((t) => t.id),
                      activeTracks.findIndex((t) => t.id === track.id),
                    );
                    setPlaying(true);
                  }}
                >
                  <div className="text-sm font-medium truncate" style={{ color: "var(--felix-text-primary)" }}>
                    {track.title}
                  </div>
                  <div className="text-xs truncate" style={{ color: "var(--felix-text-muted)" }}>
                    {track.artist || "Unknown artist"}
                  </div>
                </button>
                <div className="text-xs" style={{ color: "var(--felix-text-muted)" }}>
                  {formatDuration(track.durationSeconds)}
                </div>
                <GhostButton onClick={() => removeFromPlaylist(active.id, track.id)} title="Remove from playlist">
                  <Trash2 size={13} />
                </GhostButton>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 max-w-5xl">
      <MusicSectionHeader
        eyebrow="Mixes you've made"
        title="Playlists"
        action={
          <PrimaryButton onClick={() => setCreating(true)}>
            <Plus size={15} className="inline mr-1.5 -mt-0.5" />
            New playlist
          </PrimaryButton>
        }
      />
      {playlists.length === 0 ? (
        <MusicEmptyState icon={ListMusic} title="No playlists yet" subtitle="Create one, then add tracks from the Library." />
      ) : (
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))" }}>
          {playlists.map((p) => (
            <MusicSurface key={p.id} interactive className="p-4 flex flex-col gap-2" onClick={() => setActiveId(p.id)}>
              <div className="flex items-center justify-between">
                <ListMusic size={18} style={{ color: "var(--felix-accent)" }} />
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    removePlaylist(p.id);
                  }}
                  title="Delete playlist"
                >
                  <Trash2 size={13} style={{ color: "var(--felix-text-muted)" }} />
                </button>
              </div>
              <div className="text-sm font-medium truncate" style={{ color: "var(--felix-text-primary)" }}>
                {p.name}
              </div>
              <div className="text-xs" style={{ color: "var(--felix-text-muted)" }}>
                {p.trackIds.length} track{p.trackIds.length === 1 ? "" : "s"}
              </div>
            </MusicSurface>
          ))}
        </div>
      )}

      {creating && (
        <Modal title="Create a playlist" onClose={() => setCreating(false)}>
          <FieldLabel>Playlist name</FieldLabel>
          <TextInput autoFocus value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Late Night Study" />
          <div className="flex justify-end gap-2 mt-4">
            <GhostButton onClick={() => setCreating(false)}>Cancel</GhostButton>
            <PrimaryButton
              disabled={!newName.trim()}
              onClick={async () => {
                const playlist = await upsertPlaylist({ name: newName.trim() });
                setNewName("");
                setCreating(false);
                setActiveId(playlist.id);
              }}
            >
              Create
            </PrimaryButton>
          </div>
        </Modal>
      )}
    </div>
  );
}
