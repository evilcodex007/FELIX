import type { CompanionAnimationState } from "@/types";

/**
 * PLACEHOLDER character art for the anime Felix companion.
 *
 * This is deliberately NOT final artwork. It exists so the companion
 * window's real engineering — a transparent always-on-top window,
 * dragging, the dock-hover movement system, and the animation-state
 * framework — can be built and tested end-to-end before the character
 * sheet (front/side/expressions/poses/outfits, produced from the
 * reference photos) is painted and dropped into `public/mascot/felix/`.
 *
 * A simple chibi silhouette keeps a consistent blonde-hair / warm-features
 * silhouette so it reads as "Felix" even before final art exists, and the
 * christmas-sweater outfit recolors with the active theme's accent so the
 * seasonal outfit system has something real to switch between today.
 */
interface Props {
  state: CompanionAnimationState;
  outfit: string;
  size: number;
  blinking: boolean;
}

export function CompanionPlaceholderArt({ state, outfit, size, blinking }: Props) {
  const eyesClosed = blinking || state === "sleeping" || state === "sleepy";
  const mouthOpen = state === "talking" || state === "surprised" || state === "excited";
  const armUp = state === "waving" || state === "celebrating";
  const leaning = state === "sleepy" || state === "sleeping" ? 6 : 0;
  const sweaterColor = outfit === "christmas-sweater" ? "#8a2c2c" : "#3f4a5c";
  const sweaterTrim = outfit === "christmas-sweater" ? "#d4a24c" : "#c7cdd6";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 220"
      style={{ transform: `rotate(${leaning}deg)`, transition: "transform 0.6s ease" }}
    >
      <ellipse cx="100" cy="206" rx="46" ry="8" fill="rgba(0,0,0,0.25)" />

      {/* body / sweater */}
      <path
        d="M58 150 Q100 130 142 150 L150 205 Q100 220 50 205 Z"
        fill={sweaterColor}
      />
      <path d="M58 150 Q100 130 142 150 L140 165 Q100 150 60 165 Z" fill={sweaterTrim} />

      {/* arms */}
      <path
        d={
          armUp
            ? "M58 158 Q30 140 24 108 Q22 100 32 100 Q40 100 42 112 Q48 140 68 160 Z"
            : "M58 158 Q40 175 44 200 Q50 206 58 198 Q64 178 72 162 Z"
        }
        fill={sweaterColor}
      />
      <path d="M142 158 Q160 178 156 200 Q150 206 142 198 Q136 178 128 162 Z" fill={sweaterColor} />

      {/* neck */}
      <rect x="88" y="128" width="24" height="22" rx="8" fill="#f1c7a0" />

      {/* head */}
      <ellipse cx="100" cy="92" rx="48" ry="46" fill="#fbe2c4" />

      {/* hair back */}
      <path
        d="M52 92 Q48 40 100 34 Q152 40 148 92 Q150 70 140 60 Q120 46 100 48 Q80 46 60 60 Q50 70 52 92 Z"
        fill="#e9c77a"
      />
      {/* hair front / fringe */}
      <path
        d="M54 78 Q60 44 100 42 Q140 44 146 78 Q130 58 112 62 Q104 54 92 62 Q74 56 54 78 Z"
        fill="#f2d48f"
      />

      {/* eyes */}
      {eyesClosed ? (
        <>
          <path d="M78 94 Q86 100 94 94" stroke="#3a2a20" strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M106 94 Q114 100 122 94" stroke="#3a2a20" strokeWidth="3" fill="none" strokeLinecap="round" />
        </>
      ) : (
        <>
          <ellipse cx="85" cy="94" rx="5.5" ry="7" fill="#3a2a20" />
          <ellipse cx="115" cy="94" rx="5.5" ry="7" fill="#3a2a20" />
          <circle cx="87" cy="91" r="1.6" fill="#fff" />
          <circle cx="117" cy="91" r="1.6" fill="#fff" />
        </>
      )}

      {/* blush */}
      <ellipse cx="72" cy="108" rx="8" ry="5" fill="#f0a692" opacity="0.55" />
      <ellipse cx="128" cy="108" rx="8" ry="5" fill="#f0a692" opacity="0.55" />

      {/* mouth */}
      {mouthOpen ? (
        <ellipse cx="100" cy="114" rx="7" ry="6" fill="#7a3b33" />
      ) : (
        <path d="M90 112 Q100 118 110 112" stroke="#7a3b33" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      )}

      {/* "Zzz" while asleep */}
      {state === "sleeping" && (
        <text x="140" y="48" fontSize="18" fill="#d4a24c" fontFamily="sans-serif">
          Z z
        </text>
      )}

      <text
        x="100"
        y="216"
        textAnchor="middle"
        fontSize="7"
        fill="rgba(255,255,255,0.35)"
        fontFamily="monospace"
      >
        PLACEHOLDER ART
      </text>
    </svg>
  );
}
