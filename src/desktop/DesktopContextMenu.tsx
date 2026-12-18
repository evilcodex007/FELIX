import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import * as Icons from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  LayoutGrid,
  Palette,
  Plus,
  RefreshCw,
  Settings as SettingsIcon,
  Sparkles,
  ChevronRight,
} from "lucide-react";
import { THEME_ORDER, getTheme } from "@/themes";
import { useThemeStore } from "@/stores/themeStore";
import { useSettingsStore } from "@/stores/settingsStore";
import { useWindowStore } from "@/stores/windowStore";
import { useWidgetStore } from "@/widgets/widgetStore";
import { WIDGET_GALLERY_ORDER, WIDGET_REGISTRY } from "@/widgets/widgetRegistry";

interface Point {
  x: number;
  y: number;
}

/**
 * Right-click desktop context menu (Phase 2). Lives at the Desktop level
 * so it can reach every store it needs to act on — theme, settings,
 * window manager — without any of those stores knowing about menus.
 */
type SubmenuId = "theme" | "widget" | null;

export function DesktopContextMenu() {
  const [point, setPoint] = useState<Point | null>(null);
  const [openSubmenu, setOpenSubmenu] = useState<SubmenuId>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const themeId = useThemeStore((s) => s.themeId);
  const setTheme = useThemeStore((s) => s.setTheme);
  const settings = useSettingsStore((s) => s.settings);
  const updateSettings = useSettingsStore((s) => s.update);
  const openApp = useWindowStore((s) => s.open);
  const addWidget = useWidgetStore((s) => s.addWidget);

  useEffect(() => {
    function handleContextMenu(e: MouseEvent) {
      const target = e.target as HTMLElement;
      // Only trigger on the bare desktop surface, never inside a floating
      // window, the dock, a widget, or the launcher — those get (or will
      // get) their own context menus and shouldn't be shadowed by this one.
      if (target.closest("[data-felix-surface]")) return;
      e.preventDefault();
      setOpenSubmenu(null);
      setPoint({ x: e.clientX, y: e.clientY });
    }
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setPoint(null);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setPoint(null);
    }
    window.addEventListener("contextmenu", handleContextMenu);
    window.addEventListener("mousedown", handleClick);
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("contextmenu", handleContextMenu);
      window.removeEventListener("mousedown", handleClick);
      window.removeEventListener("keydown", handleKey);
    };
  }, []);

  if (!point) return null;

  const close = () => setPoint(null);

  const menuWidth = 240;
  const menuHeight = openSubmenu ? 320 : 260;
  const left = Math.min(point.x, window.innerWidth - menuWidth - 12);
  const top = Math.min(point.y, window.innerHeight - menuHeight - 12);

  const itemClass =
    "flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm cursor-pointer transition-colors hover:bg-white/8";

  return (
    <AnimatePresence>
      <motion.div
        ref={menuRef}
        data-felix-surface
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.96 }}
        transition={{ duration: 0.12 }}
        className="fixed z-[9999] rounded-xl py-1.5 backdrop-blur-md"
        style={{
          left,
          top,
          width: menuWidth,
          background: "var(--felix-surface)",
          border: "1px solid var(--felix-border)",
          boxShadow: "var(--felix-shadow-elevated)",
          color: "var(--felix-text-primary)",
        }}
      >
        <div className="relative px-1.5">
          <div
            className={itemClass}
            onMouseEnter={() => setOpenSubmenu("theme")}
            onClick={() => setOpenSubmenu((v) => (v === "theme" ? null : "theme"))}
          >
            <Palette size={15} color="var(--felix-accent)" />
            <span className="flex-1">Change theme</span>
            <ChevronRight size={14} style={{ color: "var(--felix-text-muted)" }} />
          </div>

          <AnimatePresence>
            {openSubmenu === "theme" && (
              <motion.div
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -6 }}
                transition={{ duration: 0.12 }}
                className="absolute top-0 left-full ml-1 rounded-xl py-1.5 max-h-72 overflow-y-auto"
                style={{
                  width: 200,
                  background: "var(--felix-surface)",
                  border: "1px solid var(--felix-border)",
                  boxShadow: "0 12px 32px rgba(0,0,0,0.4)",
                }}
              >
                {THEME_ORDER.map((id) => {
                  const theme = getTheme(id);
                  const active = id === themeId;
                  return (
                    <div
                      key={id}
                      className={itemClass}
                      style={active ? { background: "rgba(255,255,255,0.06)" } : undefined}
                      onClick={() => {
                        setTheme(id);
                        close();
                      }}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                        style={{ background: theme.palette.accent }}
                      />
                      <span className="flex-1 truncate">{theme.name}</span>
                      {active && <Sparkles size={13} color="var(--felix-accent)" />}
                    </div>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>

          <div
            className={itemClass}
            onMouseEnter={() => setOpenSubmenu("widget")}
            onClick={() => setOpenSubmenu((v) => (v === "widget" ? null : "widget"))}
          >
            <Plus size={15} color="var(--felix-accent)" />
            <span className="flex-1">Add widget</span>
            <ChevronRight size={14} style={{ color: "var(--felix-text-muted)" }} />
          </div>

          <AnimatePresence>
            {openSubmenu === "widget" && (
              <motion.div
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -6 }}
                transition={{ duration: 0.12 }}
                className="absolute top-0 left-full ml-1 rounded-xl py-1.5"
                style={{
                  width: 180,
                  background: "var(--felix-surface)",
                  border: "1px solid var(--felix-border)",
                  boxShadow: "0 12px 32px rgba(0,0,0,0.4)",
                }}
              >
                {WIDGET_GALLERY_ORDER.map((type) => {
                  const def = WIDGET_REGISTRY[type];
                  const Icon = (Icons[def.icon as keyof typeof Icons] as LucideIcon) ?? Icons.LayoutGrid;
                  return (
                    <div
                      key={type}
                      className={itemClass}
                      onClick={() => {
                        addWidget(type, { x: point.x, y: point.y });
                        close();
                      }}
                    >
                      <Icon size={15} color="var(--felix-accent)" />
                      <span className="flex-1">{def.title}</span>
                    </div>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>

          <div
            className={itemClass}
            onClick={() => {
              updateSettings({ companionEnabled: !settings.companionEnabled });
              close();
            }}
          >
            <Sparkles size={15} color="var(--felix-accent)" />
            <span className="flex-1">
              {settings.companionEnabled ? "Hide Felix" : "Show Felix"}
            </span>
          </div>

          <div className="my-1 h-px" style={{ background: "var(--felix-border)" }} />

          <div
            className={itemClass}
            onClick={() => {
              openApp("home");
              close();
            }}
          >
            <LayoutGrid size={15} color="var(--felix-accent)" />
            <span>Open launcher app</span>
          </div>

          <div
            className={itemClass}
            onClick={() => {
              openApp("settings");
              close();
            }}
          >
            <SettingsIcon size={15} color="var(--felix-accent)" />
            <span>Settings</span>
          </div>

          <div className="my-1 h-px" style={{ background: "var(--felix-border)" }} />

          <div
            className={itemClass}
            onClick={() => {
              close();
              window.location.reload();
            }}
          >
            <RefreshCw size={15} color="var(--felix-accent)" />
            <span>Refresh desktop</span>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
