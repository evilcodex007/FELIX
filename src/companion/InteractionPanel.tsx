import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { emit } from "@tauri-apps/api/event";
import {
  MessageCircle,
  ListChecks,
  BellRing,
  Sparkles,
  Settings2,
  Shirt,
  Smile,
  Check,
  ChevronLeft,
} from "lucide-react";
import type { CompanionExpression, CompanionOutfitId } from "@/types";
import { useCompanionStore } from "./companionStore";
import { useSettingsStore } from "@/stores/settingsStore";

/**
 * The small interaction panel opened by clicking Felix (spec section 7,
 * "Companion interactions"). Each top-level action emits a
 * `felix://open-app` event that the main desktop window listens for — the
 * companion never talks to the database or AI service directly, keeping
 * all business logic on the main window / Rust side.
 *
 * "Change outfit" and "Change expressions" were removed from here for a
 * while because they opened a `felix://companion-action` event nothing
 * listened for and no picker existed. Now that `companionStore.outfit`/
 * `expression` are real, persisted, rendered state (see companionStore.ts
 * and CompanionPlaceholderArt.tsx), they're back as real submenus below.
 */
const ACTIONS = [
  { id: "talk", label: "Talk to Felix", icon: MessageCircle, appId: "felix-ai" },
  { id: "help", label: "Ask for help", icon: Sparkles, appId: "felix-ai" },
  { id: "tasks", label: "Show today's tasks", icon: ListChecks, appId: "planner" },
  { id: "reminders", label: "Check reminders", icon: BellRing, appId: "wellness" },
  { id: "settings", label: "Companion settings", icon: Settings2, appId: "settings" },
] as const;

const OUTFIT_OPTIONS: { id: "auto" | CompanionOutfitId; label: string }[] = [
  { id: "auto", label: "Match the season (theme)" },
  { id: "default", label: "Everyday hoodie" },
  { id: "christmas-sweater", label: "Christmas sweater" },
  { id: "diwali-kurta", label: "Diwali kurta" },
  { id: "halloween-cloak", label: "Halloween cloak" },
  { id: "spring-cardigan", label: "Spring cardigan" },
];

const EXPRESSION_OPTIONS: { id: CompanionExpression; label: string }[] = [
  { id: "calm", label: "Calm" },
  { id: "cheerful", label: "Cheerful" },
  { id: "sleepy-eyed", label: "Sleepy-eyed" },
  { id: "focused", label: "Focused" },
];

type Submenu = "outfit" | "expression" | null;

export function InteractionPanel() {
  const panelOpen = useCompanionStore((s) => s.panelOpen);
  const setPanelOpen = useCompanionStore((s) => s.setPanelOpen);
  const settings = useSettingsStore((s) => s.settings);
  const updateSettings = useSettingsStore((s) => s.update);
  const [submenu, setSubmenu] = useState<Submenu>(null);

  const handleAction = async (action: (typeof ACTIONS)[number]) => {
    await emit("felix://open-app", { appId: action.appId });
    setPanelOpen(false);
  };

  const closePanel = () => {
    setPanelOpen(false);
    setSubmenu(null);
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
          {submenu === null ? (
            <>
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
                <div className="my-1 border-t" style={{ borderColor: "var(--felix-border, rgba(212,162,76,0.3))" }} />
                <button
                  onClick={() => setSubmenu("outfit")}
                  className="flex items-center gap-2.5 px-3 py-2 text-sm text-left hover:bg-white/5 transition-colors"
                  style={{ color: "var(--felix-text-primary, #f3e6d8)" }}
                >
                  <Shirt size={15} style={{ color: "var(--felix-accent, #d4a24c)" }} />
                  Change outfit
                </button>
                <button
                  onClick={() => setSubmenu("expression")}
                  className="flex items-center gap-2.5 px-3 py-2 text-sm text-left hover:bg-white/5 transition-colors"
                  style={{ color: "var(--felix-text-primary, #f3e6d8)" }}
                >
                  <Smile size={15} style={{ color: "var(--felix-accent, #d4a24c)" }} />
                  Change expression
                </button>
              </div>
            </>
          ) : (
            <>
              <button
                onClick={() => setSubmenu(null)}
                className="flex items-center gap-1.5 w-full px-3 py-2 text-xs font-semibold tracking-wide uppercase opacity-70 hover:opacity-100 transition-opacity"
                style={{ color: "var(--felix-text-secondary, #d9c3ae)" }}
              >
                <ChevronLeft size={13} />
                {submenu === "outfit" ? "Outfit" : "Expression"}
              </button>
              <div className="flex flex-col py-1 max-h-64 overflow-y-auto">
                {submenu === "outfit"
                  ? OUTFIT_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        onClick={async () => {
                          await updateSettings({ companionOutfit: opt.id });
                          closePanel();
                        }}
                        className="flex items-center justify-between gap-2.5 px-3 py-2 text-sm text-left hover:bg-white/5 transition-colors"
                        style={{ color: "var(--felix-text-primary, #f3e6d8)" }}
                      >
                        {opt.label}
                        {settings.companionOutfit === opt.id && (
                          <Check size={14} style={{ color: "var(--felix-accent, #d4a24c)" }} />
                        )}
                      </button>
                    ))
                  : EXPRESSION_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        onClick={async () => {
                          await updateSettings({ companionExpression: opt.id });
                          closePanel();
                        }}
                        className="flex items-center justify-between gap-2.5 px-3 py-2 text-sm text-left hover:bg-white/5 transition-colors"
                        style={{ color: "var(--felix-text-primary, #f3e6d8)" }}
                      >
                        {opt.label}
                        {settings.companionExpression === opt.id && (
                          <Check size={14} style={{ color: "var(--felix-accent, #d4a24c)" }} />
                        )}
                      </button>
                    ))}
              </div>
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
