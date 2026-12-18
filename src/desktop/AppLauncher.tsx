import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import * as Icons from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { LayoutGrid, Search, Clock3 } from "lucide-react";
import { APP_REGISTRY } from "@/modules/registry";
import type { AppId } from "@/types";
import { useWindowStore } from "@/stores/windowStore";

const RECENT_APPS_KEY = "felix.launcher.recentApps";
const MAX_RECENT = 5;

function loadRecent(): AppId[] {
  try {
    const raw = localStorage.getItem(RECENT_APPS_KEY);
    const ids = raw ? (JSON.parse(raw) as AppId[]) : [];
    return ids.filter((id) => APP_REGISTRY[id]);
  } catch {
    return [];
  }
}

function pushRecent(id: AppId) {
  const next = [id, ...loadRecent().filter((existing) => existing !== id)].slice(0, MAX_RECENT);
  localStorage.setItem(RECENT_APPS_KEY, JSON.stringify(next));
}

function AppIcon({ name }: { name: string }) {
  const Icon = (Icons[name as keyof typeof Icons] as LucideIcon) ?? Icons.AppWindow;
  return <Icon size={20} color="var(--felix-accent)" strokeWidth={1.75} />;
}

/**
 * Modular application launcher (spec section 6). Every entry in
 * APP_REGISTRY shows up here automatically, including future modules —
 * nothing app-specific is hardcoded in this component.
 *
 * Phase 2 additions: a search box that filters by title/description,
 * a "Recent" row (tracked in localStorage, most-recently-launched apps),
 * and the remaining apps grouped into "Available" / "Coming soon"
 * categories so the Phase-1-only grid doesn't look flat as more modules
 * ship.
 */
export function AppLauncher() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [recent, setRecent] = useState<AppId[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const openApp = useWindowStore((s) => s.open);

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.code === "Space") {
        e.preventDefault();
        setOpen((v) => !v);
      }
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  useEffect(() => {
    if (open) {
      setRecent(loadRecent());
      setQuery("");
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const launch = (id: AppId) => {
    pushRecent(id);
    openApp(id);
    setOpen(false);
  };

  const allApps = useMemo(() => Object.values(APP_REGISTRY), []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allApps;
    return allApps.filter(
      (app) => app.title.toLowerCase().includes(q) || app.description.toLowerCase().includes(q)
    );
  }, [allApps, query]);

  const recentApps = recent.map((id) => APP_REGISTRY[id]).filter(Boolean);
  const available = filtered.filter((app) => app.status === "available");
  const comingSoon = filtered.filter((app) => app.status === "placeholder");

  const AppTile = ({ app }: { app: (typeof allApps)[number] }) => (
    <button
      onClick={() => launch(app.id)}
      className="felix-card-hover flex flex-col items-center gap-2 p-3 rounded-2xl transition-colors hover:bg-white/5"
    >
      <div
        className="w-12 h-12 rounded-2xl flex items-center justify-center"
        style={{ background: "var(--felix-surface-alt)", border: "1px solid var(--felix-border)" }}
      >
        <AppIcon name={app.icon} />
      </div>
      <span className="text-xs text-center" style={{ color: "var(--felix-text-primary)" }}>
        {app.title}
      </span>
    </button>
  );

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="absolute top-5 left-5 z-[9500] w-11 h-11 rounded-2xl flex items-center justify-center backdrop-blur-md"
        style={{ background: "var(--felix-surface-alt)", border: "1px solid var(--felix-border)" }}
        aria-label="Open application launcher (Ctrl+Space)"
        data-felix-surface
      >
        <LayoutGrid size={19} color="var(--felix-accent)" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-[9600] flex items-center justify-center"
            style={{ background: "rgba(10,6,6,0.55)", backdropFilter: "blur(6px)" }}
            onClick={() => setOpen(false)}
            data-felix-surface
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              className="rounded-3xl p-8 w-[640px] max-w-[90vw] max-h-[80vh] overflow-y-auto"
              style={{
                background: "var(--felix-surface)",
                border: "1px solid var(--felix-border)",
                boxShadow: "var(--felix-shadow-elevated), var(--felix-shadow-inset-line)",
              }}
            >
              <div className="relative mb-5">
                <Search
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2"
                  color="var(--felix-text-muted)"
                />
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search apps…"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl text-sm outline-none"
                  style={{
                    background: "var(--felix-surface-alt)",
                    border: "1px solid var(--felix-border)",
                    color: "var(--felix-text-primary)",
                  }}
                />
              </div>

              {!query && recentApps.length > 0 && (
                <div className="mb-6">
                  <h2
                    className="flex items-center gap-1.5 text-sm font-semibold tracking-wide uppercase mb-3"
                    style={{ color: "var(--felix-text-muted)" }}
                  >
                    <Clock3 size={13} />
                    Recent
                  </h2>
                  <div className="grid grid-cols-4 gap-4">
                    {recentApps.map((app) => (
                      <AppTile key={`recent-${app.id}`} app={app} />
                    ))}
                  </div>
                </div>
              )}

              {available.length > 0 && (
                <div className="mb-6">
                  <h2
                    className="text-sm font-semibold tracking-wide uppercase mb-3"
                    style={{ color: "var(--felix-text-muted)" }}
                  >
                    Available
                  </h2>
                  <div className="grid grid-cols-4 gap-4">
                    {available.map((app) => (
                      <AppTile key={app.id} app={app} />
                    ))}
                  </div>
                </div>
              )}

              {comingSoon.length > 0 && (
                <div>
                  <h2
                    className="text-sm font-semibold tracking-wide uppercase mb-3"
                    style={{ color: "var(--felix-text-muted)" }}
                  >
                    Coming soon
                  </h2>
                  <div className="grid grid-cols-4 gap-4 opacity-60">
                    {comingSoon.map((app) => (
                      <AppTile key={app.id} app={app} />
                    ))}
                  </div>
                </div>
              )}

              {filtered.length === 0 && (
                <p className="text-sm text-center py-8" style={{ color: "var(--felix-text-muted)" }}>
                  No apps match "{query}"
                </p>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
