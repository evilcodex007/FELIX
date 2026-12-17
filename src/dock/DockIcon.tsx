import { useRef } from "react";
import { motion } from "framer-motion";
import * as Icons from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { AppDefinition } from "@/types";
import { emitDockHover, getMainWindowScreenFrame } from "@/services/companionBridge";

interface Props {
  app: AppDefinition;
  isOpen: boolean;
  isFocused: boolean;
  onLaunch: (id: AppDefinition["id"]) => void;
}

export function DockIcon({ app, isOpen, isFocused, onLaunch }: Props) {
  const ref = useRef<HTMLButtonElement>(null);
  const Icon = (Icons[app.icon as keyof typeof Icons] as LucideIcon) ?? Icons.AppWindow;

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
      await emitDockHover({ appId: app.id, screenX, screenY });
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

  return (
    <div className="relative flex flex-col items-center group">
      <motion.button
        ref={ref}
        onMouseEnter={handleEnter}
        onMouseLeave={handleLeave}
        onClick={() => onLaunch(app.id)}
        whileHover={{ y: -10, scale: 1.12 }}
        whileTap={{ scale: 0.95 }}
        transition={{ type: "spring", stiffness: 420, damping: 22 }}
        className="relative flex items-center justify-center w-12 h-12 rounded-2xl"
        style={{
          background: "var(--felix-surface-alt)",
          border: "1px solid var(--felix-dock-border)",
          boxShadow: isFocused ? `0 0 18px var(--felix-dock-glow)` : "none",
        }}
        aria-label={app.title}
      >
        <Icon size={22} color="var(--felix-accent)" strokeWidth={1.75} />
      </motion.button>

      {isOpen && (
        <span
          className="absolute -bottom-2 w-1.5 h-1.5 rounded-full"
          style={{ background: "var(--felix-accent)" }}
        />
      )}

      <span
        className="pointer-events-none absolute -top-9 opacity-0 group-hover:opacity-100 transition-opacity duration-150 text-xs px-2 py-1 rounded-lg whitespace-nowrap"
        style={{
          background: "var(--felix-surface)",
          color: "var(--felix-text-primary)",
          border: "1px solid var(--felix-border)",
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
