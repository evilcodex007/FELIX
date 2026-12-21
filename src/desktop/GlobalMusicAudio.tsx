import { useEffect, useRef } from "react";
import { convertFileSrc } from "@tauri-apps/api/core";
import { useMusicStore, bindMusicAudioElement } from "@/stores/musicStore";

/**
 * The real `<audio>` element behind Music Universe, mounted once at the
 * desktop root (see Desktop.tsx) instead of inside the Music module window.
 *
 * Previously this element lived in MusicPlayerBar, which only exists while
 * the Music app window is open — so closing that window silently stopped
 * playback even though the store still said `isPlaying: true`, and no
 * desktop widget could ever reflect real playback state. Moving it here
 * makes music a genuine background service: it keeps playing across
 * opening/closing windows and switching rooms, the same way a real OS
 * media player would, and both the Music module's player bar and the
 * desktop Music widget now read the same live state instead of each
 * needing their own audio element.
 */
export function GlobalMusicAudio() {
  const queue = useMusicStore((s) => s.queue);
  const currentIndex = useMusicStore((s) => s.currentIndex);
  const isPlaying = useMusicStore((s) => s.isPlaying);
  const repeat = useMusicStore((s) => s.repeat);
  const volume = useMusicStore((s) => s.volume);
  const tracks = useMusicStore((s) => s.tracks);
  const setPlaying = useMusicStore((s) => s.setPlaying);
  const next = useMusicStore((s) => s.next);
  const recordPlayed = useMusicStore((s) => s.recordPlayed);
  const setPlaybackPosition = useMusicStore((s) => s.setPlaybackPosition);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  const trackId = currentIndex >= 0 ? queue[currentIndex] : null;
  const track = trackId ? tracks.find((t) => t.id === trackId) ?? null : null;

  useEffect(() => {
    bindMusicAudioElement(audioRef.current);
    return () => bindMusicAudioElement(null);
  }, []);

  // Load a new source whenever the resolved track changes.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!track) {
      audio.pause();
      audio.removeAttribute("src");
      setPlaybackPosition(0, 0);
      return;
    }
    audio.src = convertFileSrc(track.filePath);
    setPlaybackPosition(0, 0);
    if (isPlaying) void audio.play().catch(() => setPlaying(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track?.id]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !track) return;
    if (isPlaying) void audio.play().catch(() => setPlaying(false));
    else audio.pause();
  }, [isPlaying, track, setPlaying]);

  useEffect(() => {
    const audio = audioRef.current;
    if (audio) audio.volume = volume;
  }, [volume]);

  return (
    <audio
      ref={audioRef}
      onLoadedMetadata={(e) => setPlaybackPosition(0, e.currentTarget.duration || 0)}
      onTimeUpdate={(e) => setPlaybackPosition(e.currentTarget.currentTime, e.currentTarget.duration || 0)}
      onEnded={() => {
        if (!track) return;
        void recordPlayed(track.id);
        if (repeat === "one") {
          const audio = audioRef.current;
          if (audio) {
            audio.currentTime = 0;
            void audio.play();
          }
        } else {
          next();
        }
      }}
    />
  );
}
