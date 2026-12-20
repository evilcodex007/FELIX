import { useEffect, useRef, useState } from "react";
import { convertFileSrc } from "@tauri-apps/api/core";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  Volume2,
  Volume1,
  VolumeX,
  Heart,
} from "lucide-react";
import { useMusicStore } from "@/stores/musicStore";
import { GhostButton, TrackArt, formatDuration } from "./shared/ui";

export function MusicPlayerBar() {
  const queue = useMusicStore((s) => s.queue);
  const currentIndex = useMusicStore((s) => s.currentIndex);
  const isPlaying = useMusicStore((s) => s.isPlaying);
  const shuffle = useMusicStore((s) => s.shuffle);
  const repeat = useMusicStore((s) => s.repeat);
  const volume = useMusicStore((s) => s.volume);
  const tracks = useMusicStore((s) => s.tracks);
  const setPlaying = useMusicStore((s) => s.setPlaying);
  const togglePlay = useMusicStore((s) => s.togglePlay);
  const next = useMusicStore((s) => s.next);
  const prev = useMusicStore((s) => s.prev);
  const toggleShuffle = useMusicStore((s) => s.toggleShuffle);
  const cycleRepeat = useMusicStore((s) => s.cycleRepeat);
  const setVolume = useMusicStore((s) => s.setVolume);
  const setFavorite = useMusicStore((s) => s.setFavorite);
  const recordPlayed = useMusicStore((s) => s.recordPlayed);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [seeking, setSeeking] = useState<number | null>(null);

  const trackId = currentIndex >= 0 ? queue[currentIndex] : null;
  const track = trackId ? tracks.find((t) => t.id === trackId) ?? null : null;

  // Load a new source whenever the resolved track changes.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!track) {
      audio.pause();
      audio.removeAttribute("src");
      return;
    }
    audio.src = convertFileSrc(track.filePath);
    setCurrentTime(0);
    setDuration(0);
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

  if (!track) return null;

  const VolumeIcon = volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;
  const RepeatIcon = repeat === "one" ? Repeat1 : Repeat;

  return (
    <div className="music-player-bar">
      <audio
        ref={audioRef}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
        onTimeUpdate={(e) => {
          if (seeking == null) setCurrentTime(e.currentTarget.currentTime);
        }}
        onEnded={() => {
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

      <div className="flex items-center gap-3 min-w-0">
        <TrackArt track={track} size={44} />
        <div className="min-w-0">
          <div className="text-sm font-medium truncate" style={{ color: "var(--felix-text-primary)" }}>
            {track.title}
          </div>
          <div className="text-xs truncate" style={{ color: "var(--felix-text-muted)" }}>
            {track.artist || "Unknown artist"}
          </div>
        </div>
        <GhostButton
          className="flex-shrink-0"
          onClick={() => setFavorite(track.id, !track.favorite)}
          title={track.favorite ? "Remove favorite" : "Add favorite"}
        >
          <Heart size={14} fill={track.favorite ? "var(--felix-primary)" : "none"} color={track.favorite ? "var(--felix-primary)" : "currentColor"} />
        </GhostButton>
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-center gap-3">
          <GhostButton onClick={toggleShuffle} className={shuffle ? "opacity-100" : "opacity-55"} title="Shuffle">
            <Shuffle size={14} />
          </GhostButton>
          <GhostButton onClick={prev} title="Previous">
            <SkipBack size={16} />
          </GhostButton>
          <button
            onClick={togglePlay}
            title={isPlaying ? "Pause" : "Play"}
            className="felix-focus-ring w-9 h-9 rounded-full flex items-center justify-center"
            style={{ background: "var(--felix-primary)", color: "white" }}
          >
            {isPlaying ? <Pause size={16} /> : <Play size={16} className="ml-0.5" />}
          </button>
          <GhostButton onClick={next} title="Next">
            <SkipForward size={16} />
          </GhostButton>
          <GhostButton
            onClick={cycleRepeat}
            className={repeat !== "off" ? "opacity-100" : "opacity-55"}
            title={`Repeat: ${repeat}`}
          >
            <RepeatIcon size={14} />
          </GhostButton>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[0.65rem] w-9 text-right" style={{ color: "var(--felix-text-muted)" }}>
            {formatDuration(seeking ?? currentTime)}
          </span>
          <input
            type="range"
            className="music-seek"
            min={0}
            max={duration || track.durationSeconds || 0}
            step={0.1}
            value={seeking ?? currentTime}
            onChange={(e) => setSeeking(Number(e.target.value))}
            onMouseUp={(e) => {
              const audio = audioRef.current;
              if (audio) audio.currentTime = Number((e.target as HTMLInputElement).value);
              setSeeking(null);
            }}
          />
          <span className="text-[0.65rem] w-9" style={{ color: "var(--felix-text-muted)" }}>
            {formatDuration(duration || track.durationSeconds)}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2">
        <VolumeIcon size={15} style={{ color: "var(--felix-text-muted)" }} />
        <input
          type="range"
          className="music-seek"
          style={{ maxWidth: 90 }}
          min={0}
          max={1}
          step={0.01}
          value={volume}
          onChange={(e) => setVolume(Number(e.target.value))}
        />
      </div>
    </div>
  );
}
