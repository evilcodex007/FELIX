import { useRef } from "react";
import { motion } from "framer-motion";
import * as Icons from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { AppDefinition } from "@/types";
import { emitDockHover, getMainWindowScreenFrame } from "@/services/companionBridge";
import { expressionForApp } from "./dockExpressions";
import type { DockPosition } from "./dockLayout";

interface Props {
  app: AppDefinition;
  isOpen: boolean;
  isFocused: boolean;
  position: DockPosition;
  iconSize: number;
  onLaunch: (id: AppDefinition["id"]) => void;
}

export function DockIcon({ app, isOpen, isFocused, position, iconSize, onLaunch }: Props) {
  const ref = useRef<HTMLButtonElement>(null);
  const Icon = (Icons[app.icon as keyof typeof Icons] as LucideIcon) ?? Icons.AppWindow;
  const vertical = position === "left" || position === "right";

  const handleEnter = async () => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    try {
      const frame = await getMainWindowScreenFrame();
      // Tauri windows have no border offset we need to correct for here —
      // getBoundingClientRect is already relative to the webview's own
      // client area, which starts at the window's logical origin.
      const screenX = frame.x + rect.left + rect.width / 2;
      const screenY = frame.y + rect.top;
      await emitDockHover({
        appId: app.id,
        screenX,
        screenY,
        expression: expressionForApp(app.id),
      });
    } catch (err) {
      // Companion bridge is best-effort — a failure here must never block
      // the dock itself from working.
      console.debug("Dock hover emit failed (companion window may be disabled)", err);
    }
  };

  const handleLeave = async () => {
    try {
      await emitDockHover({ appId: null, screenX: 0, screenY: 0 });
    } catch {
      /* best-effort */
    }
  };

  const hoverMotion = vertical
    ? { x: position === "left" ? 10 : -10, scale: 1.12 }
    : { y: -10, scale: 1.12 };
  const dotPositionClass = vertical
    ? position === "left"
      ? "-right-2 top-1/2 -translate-y-1/2"
      : "-left-2 top-1/2 -translate-y-1/2"
    : "-bottom-2 left-1/2 -translate-x-1/2";
  const tooltipClass = vertical
    ? position === "left"
      ? "left-full ml-3 top-1/2 -translate-y-1/2"
      : "right-full mr-3 top-1/2 -translate-y-1/2"
    : "-top-9 left-1/2 -translate-x-1/2";

  return (
    <div className={`relative flex ${vertical ? "flex-row items-center" : "flex-col items-center"} group`}>
      <motion.button
        ref={ref}
        onMouseEnter={handleEnter}
        onMouseLeave={handleLeave}
        onClick={() => onLaunch(app.id)}
        whileHover={hoverMotion}
        whileTap={{ scale: 0.95 }}
        transition={{ type: "spring", stiffness: 420, damping: 22 }}
        className="relative flex items-center justify-center rounded-2xl"
        style={{
          width: iconSize,
          height: iconSize,
          background: "var(--felix-surface-alt)",
          border: "1px solid var(--felix-dock-border)",
          boxShadow: isFocused ? `0 0 18px var(--felix-dock-glow)` : "none",
        }}
        aria-label={app.title}
      >
        <Icon size={Math.round(iconSize * 0.34)} color="var(--felix-accent)" strokeWidth={1.75} />
      </motion.button>

      {isOpen && (
        <span
          className={`absolute w-1.5 h-1.5 rounded-full ${isFocused ? "animate-flicker-glow" : ""} ${dotPositionClass}`}
          style={{ background: "var(--felix-accent)", boxShadow: "0 0 6px var(--felix-dock-glow)" }}
        />
      )}

      <span
        className={`felix-focus-ring pointer-events-none absolute opacity-0 scale-95 group-hover:opacity-100 group-hover:scale-100 transition-all duration-150 text-xs px-2.5 py-1.5 rounded-xl whitespace-nowrap ${tooltipClass}`}
        style={{
          background: "var(--felix-surface)",
          color: "var(--felix-text-primary)",
          border: "1px solid var(--felix-border)",
          boxShadow: "var(--felix-shadow-soft)",
          fontFamily: "var(--felix-font-display)",
        }}
      >
        {app.title}
        {app.status === "placeholder" && (
          <span style={{ color: "var(--felix-text-muted)" }}> · Phase {app.phase}</span>
        )}
      </span>
    </div>
  );
}
