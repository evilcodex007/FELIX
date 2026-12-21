import { Music, Play, Pause, SkipBack, SkipForward } from "lucide-react";
import { useMusicStore } from "@/stores/musicStore";
import { TrackArt, formatDuration } from "@/modules/music/shared/ui";

/**
 * The desktop's real music mini-player. Reads the same `musicStore` state
 * the Music module's own player bar does, backed by the same single
 * `<audio>` element (see GlobalMusicAudio, mounted once at the desktop
 * root) — so this genuinely reflects and controls live playback, including
 * while the Music app window is closed, rather than a frozen snapshot.
 */
export function MusicWidget() {
  const queue = useMusicStore((s) => s.queue);
  const currentIndex = useMusicStore((s) => s.currentIndex);
  const isPlaying = useMusicStore((s) => s.isPlaying);
  const tracks = useMusicStore((s) => s.tracks);
  const togglePlay = useMusicStore((s) => s.togglePlay);
  const next = useMusicStore((s) => s.next);
  const prev = useMusicStore((s) => s.prev);
  const currentTime = useMusicStore((s) => s.currentTime);
  const duration = useMusicStore((s) => s.duration);

  const trackId = currentIndex >= 0 ? queue[currentIndex] : null;
  const track = trackId ? tracks.find((t) => t.id === trackId) ?? null : null;
  const totalSeconds = duration || track?.durationSeconds || 0;
  const progressPct = totalSeconds > 0 ? Math.min(100, (currentTime / totalSeconds) * 100) : 0;

  return (
    <div
      className="rounded-2xl px-4 py-3.5 backdrop-blur-md w-56 select-none"
      style={{ background: "var(--felix-widget-bg)", border: "1px solid var(--felix-widget-border)" }}
    >
      <div className="flex items-center gap-1.5 mb-2">
        <Music size={13} color="var(--felix-accent)" />
        <span className="text-xs font-semibold" style={{ color: "var(--felix-text-primary)" }}>
          Music
        </span>
      </div>

      {track ? (
        <>
          <div className="flex items-center gap-2.5 min-w-0">
            <TrackArt track={track} size={38} />
            <div className="min-w-0">
              <div
                className="text-sm font-display truncate"
                style={{ color: "var(--felix-text-primary)", fontFamily: "var(--felix-font-display)" }}
              >
                {track.title}
              </div>
              <div className="text-[0.65rem] truncate" style={{ color: "var(--felix-text-secondary)" }}>
                {track.artist || "Unknown artist"}
              </div>
            </div>
          </div>

          <div className="h-1 rounded-full overflow-hidden mt-2.5" style={{ background: "var(--felix-border)" }}>
            <div className="h-full rounded-full" style={{ width: `${progressPct}%`, background: "var(--felix-accent)" }} />
          </div>
          <div className="flex items-center justify-between mt-0.5">
            <span className="text-[0.6rem]" style={{ color: "var(--felix-text-muted)" }}>
              {formatDuration(currentTime)}
            </span>
            <span className="text-[0.6rem]" style={{ color: "var(--felix-text-muted)" }}>
              {formatDuration(totalSeconds)}
            </span>
          </div>

          <div className="flex items-center justify-center gap-4 mt-2">
            <button
              onClick={prev}
              title="Previous"
              className="felix-focus-ring w-6 h-6 rounded-full flex items-center justify-center"
              style={{ color: "var(--felix-text-secondary)" }}
            >
              <SkipBack size={14} />
            </button>
            <button
              onClick={togglePlay}
              title={isPlaying ? "Pause" : "Play"}
              className="felix-focus-ring w-8 h-8 rounded-full flex items-center justify-center"
              style={{ background: "var(--felix-primary)", color: "white" }}
            >
              {isPlaying ? <Pause size={14} /> : <Play size={14} className="ml-0.5" />}
            </button>
            <button
              onClick={next}
              title="Next"
              className="felix-focus-ring w-6 h-6 rounded-full flex items-center justify-center"
              style={{ color: "var(--felix-text-secondary)" }}
            >
              <SkipForward size={14} />
            </button>
          </div>
        </>
      ) : (
        <div className="text-[0.7rem]" style={{ color: "var(--felix-text-muted)" }}>
          Nothing playing — open Music to start listening.
        </div>
      )}
    </div>
  );
}
