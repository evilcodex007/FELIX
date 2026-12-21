import { useSettingsStore } from "@/stores/settingsStore";
import { useRoomEnvironment } from "./useRoomEnvironment";
import { ROOM_REGISTRY, resolveBackground } from "./roomBackgrounds";
import { RoomHotspot2D } from "./RoomHotspot2D";
import { RoomFelix2D } from "./RoomFelix2D";
import { RoomAmbientEffects } from "./RoomAmbientEffects";
import type { ROOM_HOTSPOTS } from "./roomHotspots";
import type { WeatherCondition } from "@/types";

interface Props {
  showFelix: boolean;
}

/**
 * The full-screen desktop home screen: a real, licensed room photograph
 * (src/assets/rooms/ — see roomBackgrounds.ts), not a code-drawn
 * approximation of one. Lighting still comes from the real system clock and
 * real weather via useRoomEnvironment, but instead of driving hand-drawn SVG
 * gradients it now (a) picks whichever actual supplied photo is closest to
 * the current time/weather, and (b) lays a color-grade scrim + weather
 * overlay on top of that photo for the atmosphere the photo itself doesn't
 * already show.
 */
export function IllustratedRoom({ showFelix }: Props) {
  const { palette, condition } = useRoomEnvironment();
  const activeRoom = useSettingsStore((s) => s.settings.activeRoom);
  const ambientEffectsEnabled = useSettingsStore((s) => s.settings.roomAmbientEffectsEnabled);
  const room = ROOM_REGISTRY[activeRoom];
  const { image, isExactWeather, isExactPhase } = resolveBackground(room, palette.phase, condition);

  return (
    <div className="absolute inset-0 overflow-hidden bg-black">
      <img
        key={image}
        src={image}
        alt=""
        className="absolute inset-0 w-full h-full object-cover animate-[felix-room-fade_700ms_ease-out]"
        draggable={false}
      />

      {/* Color-grade scrim: only as strong as needed to cover what the
          actual photo doesn't already depict (e.g. a daytime photo used at
          night, or a daytime rain photo used in the evening). */}
      {!isExactPhase && (
        <div
          className="absolute inset-0 pointer-events-none mix-blend-multiply transition-opacity duration-700"
          style={{ backgroundColor: palette.wallShadow, opacity: palette.interiorTintOpacity + 0.25 }}
        />
      )}
      {!isExactPhase && palette.celestial === "moon" && (
        <div
          className="absolute inset-0 pointer-events-none transition-opacity duration-700"
          style={{
            background: `linear-gradient(180deg, ${palette.skyTop}55 0%, transparent 45%)`,
          }}
        />
      )}

      <WeatherOverlay condition={condition} coveredByPhoto={isExactWeather} />

      {ambientEffectsEnabled && (
        <RoomAmbientEffects
          glows={image === room.images.night ? room.ambientGlows.night ?? room.ambientGlows.day : room.ambientGlows.day}
          phase={palette.phase}
        />
      )}

      {/* Soft vignette for depth, always on regardless of which photo is live. */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(ellipse at 50% 46%, transparent 55%, rgba(0,0,0,0.5) 100%)",
          opacity: palette.vignette,
        }}
      />

      {Object.entries(room.hotspots).map(([hotspotId, style]) =>
        style ? (
          <RoomHotspot2D
            key={hotspotId}
            hotspotId={hotspotId as keyof typeof ROOM_HOTSPOTS}
            style={style}
          />
        ) : null
      )}

      {showFelix && <RoomFelix2D style={room.felixPosition} />}
    </div>
  );
}

function WeatherOverlay({
  condition,
  coveredByPhoto,
}: {
  condition: WeatherCondition;
  coveredByPhoto: boolean;
}) {
  // If the live photo itself already shows this weather (e.g. the room's
  // real rainy photo is in use), don't draw a second rain effect on top of
  // it — only synthesize the effect when the photo on screen doesn't
  // already depict the real condition.
  if (coveredByPhoto) return null;
  const isRainy = condition === "rain" || condition === "storm";
  const isSnowy = condition === "snow";
  if (!isRainy && !isSnowy) return null;

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden>
      {isRainy &&
        Array.from({ length: 40 }).map((_, i) => {
          const left = (i * 37) % 100;
          const delay = (i % 10) * 0.15;
          const duration = 0.6 + (i % 5) * 0.08;
          return (
            <div
              key={i}
              className="absolute w-px bg-white/30"
              style={{
                left: `${left}%`,
                top: "-10%",
                height: "16%",
                animation: `felix-rain-fall ${duration}s linear ${delay}s infinite`,
                transform: "rotate(12deg)",
              }}
            />
          );
        })}
      {isSnowy &&
        Array.from({ length: 30 }).map((_, i) => {
          const left = (i * 53) % 100;
          const delay = (i % 12) * 0.3;
          const duration = 5 + (i % 6);
          return (
            <div
              key={i}
              className="absolute rounded-full bg-white/70"
              style={{
                left: `${left}%`,
                top: "-5%",
                width: 4,
                height: 4,
                animation: `felix-snow-fall ${duration}s linear ${delay}s infinite`,
              }}
            />
          );
        })}
    </div>
  );
}
