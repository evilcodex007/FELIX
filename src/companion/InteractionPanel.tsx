import { motion, AnimatePresence } from "framer-motion";
import { emit } from "@tauri-apps/api/event";
import {
  MessageCircle,
  ListChecks,
  BellRing,
  Sparkles,
  Shirt,
  Smile,
  Settings2,
} from "lucide-react";
import { useCompanionStore } from "./companionStore";

/**
 * The small interaction panel opened by clicking Felix (spec section 7,
 * "Companion interactions"). Each action emits a `felix://open-app` or
 * `felix://companion-action` event that the main desktop window listens
 * for — the companion window never talks to the database or AI service
 * directly, keeping all business logic on the main window / Rust side.
 */
const ACTIONS = [
  { id: "talk", label: "Talk to Felix", icon: MessageCircle, appId: "felix-ai" },
  { id: "help", label: "Ask for help", icon: Sparkles, appId: "felix-ai" },
  { id: "tasks", label: "Show today's tasks", icon: ListChecks, appId: "planner" },
  { id: "reminders", label: "Check reminders", icon: BellRing, appId: "wellness" },
  { id: "outfit", label: "Change outfit", icon: Shirt, appId: null },
  { id: "expression", label: "Change expressions", icon: Smile, appId: null },
  { id: "settings", label: "Companion settings", icon: Settings2, appId: "settings" },
] as const;

export function InteractionPanel() {
  const panelOpen = useCompanionStore((s) => s.panelOpen);
  const setPanelOpen = useCompanionStore((s) => s.setPanelOpen);

  const handleAction = async (action: (typeof ACTIONS)[number]) => {
    if (action.appId) {
      await emit("felix://open-app", { appId: action.appId });
    } else {
      await emit("felix://companion-action", { action: action.id });
    }
    setPanelOpen(false);
  };

  return (
    <AnimatePresence>
      {panelOpen && (
        <motion.div
          initial={{ opacity: 0, y: 8, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.95 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-56 rounded-2xl border backdrop-blur-xl overflow-hidden shadow-window"
          style={{
            background: "var(--felix-surface, rgba(30,20,20,0.85))",
            borderColor: "var(--felix-border, rgba(212,162,76,0.3))",
          }}
        >
          <div className="px-3 py-2 text-xs font-semibold tracking-wide uppercase opacity-70"
               style={{ color: "var(--felix-text-secondary, #d9c3ae)" }}>
            Felix
          </div>
          <div className="flex flex-col py-1">
            {ACTIONS.map((action) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.id}
                  onClick={() => handleAction(action)}
                  className="flex items-center gap-2.5 px-3 py-2 text-sm text-left hover:bg-white/5 transition-colors"
                  style={{ color: "var(--felix-text-primary, #f3e6d8)" }}
                >
                  <Icon size={15} style={{ color: "var(--felix-accent, #d4a24c)" }} />
                  {action.label}
                </button>
              );
            })}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
