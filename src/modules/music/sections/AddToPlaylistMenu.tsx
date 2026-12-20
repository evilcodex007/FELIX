import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Plus } from "lucide-react";
import { useMusicStore } from "@/stores/musicStore";

/**
 * Rendered through a portal into `document.body` with `position: fixed`,
 * anchored to the trigger button's own screen rect — not positioned
 * relative to the track row. The track list lives inside a scrollable
 * container (`overflow-y-auto`), which would otherwise clip an
 * absolutely-positioned dropdown the moment the triggering row is near
 * the bottom of the visible area.
 */
export function AddToPlaylistMenu({
  trackId,
  anchorRect,
  onClose,
}: {
  trackId: string;
  anchorRect: DOMRect;
  onClose: () => void;
}) {
  const playlists = useMusicStore((s) => s.playlists);
  const addToPlaylist = useMusicStore((s) => s.addToPlaylist);
  const removeFromPlaylist = useMusicStore((s) => s.removeFromPlaylist);
  const upsertPlaylist = useMusicStore((s) => s.upsertPlaylist);
  const ref = useRef<HTMLDivElement | null>(null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [onClose]);

  async function handleCreate() {
    const name = newName.trim();
    if (!name) return;
    const playlist = await upsertPlaylist({ name });
    await addToPlaylist(playlist.id, trackId);
    onClose();
  }

  const menuWidth = 200;
  const left = Math.min(anchorRect.right - menuWidth, window.innerWidth - menuWidth - 8);
  const top = Math.min(anchorRect.bottom + 4, window.innerHeight - 8);

  return createPortal(
    <div
      ref={ref}
      className="fixed z-50 rounded-lg overflow-hidden"
      style={{
        left,
        top,
        width: menuWidth,
        background: "var(--felix-surface)",
        border: "1px solid var(--felix-border)",
        boxShadow: "var(--felix-shadow-elevated)",
      }}
    >
      {playlists.length === 0 && (
        <div className="px-3 py-2.5 text-xs" style={{ color: "var(--felix-text-muted)" }}>
          No playlists yet.
        </div>
      )}
      {playlists.map((p) => {
        const has = p.trackIds.includes(trackId);
        return (
          <button
            key={p.id}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 text-xs text-left hover:brightness-110"
            style={{ color: "var(--felix-text-secondary)" }}
            onClick={() => (has ? removeFromPlaylist(p.id, trackId) : addToPlaylist(p.id, trackId))}
          >
            <span className="truncate">{p.name}</span>
            {has && <Check size={12} color="var(--felix-primary)" />}
          </button>
        );
      })}
      {creating ? (
        <div className="p-2 border-t flex flex-col gap-1.5" style={{ borderColor: "var(--felix-border)" }}>
          <input
            autoFocus
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void handleCreate();
              if (e.key === "Escape") setCreating(false);
            }}
            placeholder="Playlist name"
            className="felix-focus-ring text-xs rounded-md px-2 py-1.5"
            style={{ background: "var(--felix-surface-alt)", border: "1px solid var(--felix-border)", color: "var(--felix-text-primary)" }}
          />
          <div className="flex justify-end gap-1.5">
            <button className="text-xs px-2 py-1" style={{ color: "var(--felix-text-muted)" }} onClick={() => setCreating(false)}>
              Cancel
            </button>
            <button
              className="text-xs px-2 py-1 rounded-md"
              style={{ background: "var(--felix-primary)", color: "white" }}
              disabled={!newName.trim()}
              onClick={handleCreate}
            >
              Create
            </button>
          </div>
        </div>
      ) : (
        <button
          className="w-full flex items-center gap-1.5 px-3 py-2 text-xs text-left border-t"
          style={{ color: "var(--felix-text-secondary)", borderColor: "var(--felix-border)" }}
          onClick={() => setCreating(true)}
        >
          <Plus size={12} /> New playlist…
        </button>
      )}
    </div>,
    document.body,
  );
}
