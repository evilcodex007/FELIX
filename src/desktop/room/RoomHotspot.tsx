import { useState, type ReactNode } from "react";
import { Html } from "@react-three/drei";
import { useWindowStore } from "@/stores/windowStore";
import { ROOM_HOTSPOTS } from "./roomHotspots";

interface Props {
  hotspotId: keyof typeof ROOM_HOTSPOTS;
  children: ReactNode;
  /** Where to float the label, relative to the hotspot's local origin. */
  labelOffset?: [number, number, number];
}

/**
 * Wraps a real, clickable piece of furniture. Every id here resolves
 * through ROOM_HOTSPOTS to an app already in APP_REGISTRY — clicking the
 * bookshelf really opens Books, clicking the desk really opens FELIX AI.
 * Objects with no genuine destination don't get wrapped in this at all.
 */
export function RoomHotspot({ hotspotId, children, labelOffset = [0, 0, 0] }: Props) {
  const [hovered, setHovered] = useState(false);
  const open = useWindowStore((s) => s.open);
  const def = ROOM_HOTSPOTS[hotspotId];

  return (
    <group
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        setHovered(false);
        document.body.style.cursor = "auto";
      }}
      onClick={(e) => {
        e.stopPropagation();
        open(def.appId);
      }}
      scale={hovered ? 1.03 : 1}
    >
      {children}
      {hovered && (
        <Html position={labelOffset} center distanceFactor={8} occlude={false}>
          <div
            className="felix-eyebrow whitespace-nowrap px-3 py-1.5 rounded-full pointer-events-none"
            style={{
              background: "var(--felix-surface)",
              color: "var(--felix-text-primary)",
              border: "1px solid var(--felix-border)",
              boxShadow: "var(--felix-shadow-soft)",
              fontFamily: "var(--felix-font-display)",
            }}
          >
            {def.label}
          </div>
        </Html>
      )}
    </group>
  );
}
