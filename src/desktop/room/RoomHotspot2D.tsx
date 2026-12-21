import { useState, type CSSProperties } from "react";
import { useWindowStore } from "@/stores/windowStore";
import { ROOM_HOTSPOTS } from "./roomHotspots";

interface Props {
  hotspotId: keyof typeof ROOM_HOTSPOTS;
  /** Percent-based rect (left/top/width/height) over the furniture it sits on. */
  style: CSSProperties;
}

/**
 * A clickable region laid over one piece of the illustrated room's furniture.
 * Every hotspot resolves through ROOM_HOTSPOTS to a real, already-registered
 * app — there is no purely decorative object wired up as if it were
 * interactive (plants, rug, fairy lights intentionally have none of these).
 */
export function RoomHotspot2D({ hotspotId, style }: Props) {
  const [hovered, setHovered] = useState(false);
  const open = useWindowStore((s) => s.open);
  const { appId, label } = ROOM_HOTSPOTS[hotspotId];

  return (
    <button
      type="button"
      className="absolute cursor-pointer"
      style={{ ...style, background: "transparent", border: "none", padding: 0 }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={() => open(appId)}
      aria-label={label}
      title={label}
    >
      <div
        className="w-full h-full rounded-2xl transition-all duration-200"
        style={{
          boxShadow: hovered ? "0 0 0 3px rgba(255,255,255,0.35) inset" : "none",
          background: hovered ? "rgba(255,255,255,0.06)" : "transparent",
        }}
      />
      {hovered && (
        <div
          className="felix-eyebrow absolute left-1/2 -translate-x-1/2 -top-8 whitespace-nowrap px-3 py-1.5 rounded-full pointer-events-none"
          style={{
            background: "var(--felix-surface)",
            color: "var(--felix-text-primary)",
            border: "1px solid var(--felix-border)",
            boxShadow: "var(--felix-shadow-soft)",
            fontFamily: "var(--felix-font-display)",
          }}
        >
          {label}
        </div>
      )}
    </button>
  );
}
