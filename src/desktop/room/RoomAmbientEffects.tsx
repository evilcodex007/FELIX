import { useMemo } from "react";
import type { AmbientGlow } from "./roomBackgrounds";
import type { RoomTimePhase } from "@/types";

interface Props {
  glows: AmbientGlow[];
  phase: RoomTimePhase;
}

/** Phases dim enough that the room's own lamps/candles/lanterns would
 * realistically be lit — daylight phases don't get a glow overlay, since
 * the photo already reads as bright without it. */
const DIM_PHASES: RoomTimePhase[] = ["sunset", "dusk", "night", "early-morning"];

const DUST_MOTE_COUNT = 16;

/**
 * Purely decorative "the room feels alive" layer on top of the illustrated
 * room photo: a soft flicker over each room's own real light fixtures
 * (roomBackgrounds.ts's ambientGlows) when the room is dim, plus a few
 * slow-drifting dust motes. Gated on settings.roomAmbientEffectsEnabled —
 * see RoomAmbientEffects' only caller, IllustratedRoom.tsx.
 */
export function RoomAmbientEffects({ glows, phase }: Props) {
  const showGlow = DIM_PHASES.includes(phase);

  const motes = useMemo(
    () =>
      Array.from({ length: DUST_MOTE_COUNT }, (_, i) => ({
        id: i,
        left: 4 + ((i * 61) % 92),
        top: 20 + ((i * 37) % 70),
        duration: 7 + (i % 5) * 1.6,
        delay: (i % 8) * -1.3,
        driftX: (i % 2 === 0 ? 1 : -1) * (8 + (i % 4) * 6),
        size: i % 3 === 0 ? 3 : 2,
      })),
    []
  );

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden>
      {showGlow &&
        glows.map((glow, i) => (
          <div
            key={i}
            className="absolute animate-flicker-glow"
            style={{
              left: glow.left,
              top: glow.top,
              width: glow.width,
              height: glow.height,
              background: `radial-gradient(circle, ${glow.color}55 0%, ${glow.color}22 45%, transparent 75%)`,
              mixBlendMode: "screen",
            }}
          />
        ))}

      {motes.map((m) => (
        <span
          key={m.id}
          className="absolute rounded-full bg-amber-100"
          style={{
            left: `${m.left}%`,
            top: `${m.top}%`,
            width: m.size,
            height: m.size,
            boxShadow: "0 0 4px 1px rgba(255,223,160,0.6)",
            ["--felix-dust-drift-x" as string]: `${m.driftX}px`,
            animation: `felix-dust-float ${m.duration}s ease-in-out ${m.delay}s infinite`,
          }}
        />
      ))}
    </div>
  );
}
