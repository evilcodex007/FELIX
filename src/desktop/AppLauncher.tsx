import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import * as Icons from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { LayoutGrid } from "lucide-react";
import { APP_REGISTRY } from "@/modules/registry";
import type { AppId } from "@/types";
import { useWindowStore } from "@/stores/windowStore";

/**
 * Modular application launcher (spec section 6). Every entry in
 * APP_REGISTRY shows up here automatically, including future modules —
 * nothing app-specific is hardcoded in this component.
 */
export function AppLauncher() {
  const [open, setOpen] = useState(false);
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

  const launch = (id: AppId) => {
    openApp(id);
    setOpen(false);
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="absolute top-5 left-5 z-[9500] w-11 h-11 rounded-2xl flex items-center justify-center backdrop-blur-md"
        style={{ background: "var(--felix-surface-alt)", border: "1px solid var(--felix-border)" }}
        aria-label="Open application launcher (Ctrl+Space)"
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
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
              className="rounded-3xl p-8 w-[640px] max-w-[90vw]"
              style={{ background: "var(--felix-surface)", border: "1px solid var(--felix-border)" }}
            >
              <h2
                className="text-sm font-semibold tracking-wide uppercase mb-5"
                style={{ color: "var(--felix-text-muted)" }}
              >
                Launch an application
              </h2>
              <div className="grid grid-cols-4 gap-4">
                {Object.values(APP_REGISTRY).map((app) => {
                  const Icon = (Icons[app.icon as keyof typeof Icons] as LucideIcon) ?? Icons.AppWindow;
                  return (
                    <button
                      key={app.id}
                      onClick={() => launch(app.id)}
                      className="flex flex-col items-center gap-2 p-3 rounded-2xl transition-colors hover:bg-white/5"
                    >
                      <div
                        className="w-12 h-12 rounded-2xl flex items-center justify-center"
                        style={{ background: "var(--felix-surface-alt)", border: "1px solid var(--felix-border)" }}
                      >
                        <Icon size={20} color="var(--felix-accent)" strokeWidth={1.75} />
                      </div>
                      <span className="text-xs text-center" style={{ color: "var(--felix-text-primary)" }}>
                        {app.title}
                      </span>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
