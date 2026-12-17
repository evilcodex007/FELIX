import { useEffect, useState } from "react";
import {
  confirmToolExecution,
  onAiToolAction,
  onAiToolConfirm,
  reportToolActionResult,
  type ToolActionRequest,
  type ToolConfirmRequest,
} from "@/services/ai";
import { useWindowStore } from "@/stores/windowStore";
import { useThemeStore } from "@/stores/themeStore";
import { useSettingsStore } from "@/stores/settingsStore";
import type { AppId, ThemeId } from "@/types";

/**
 * Executes app-level tool calls (`open_app`, `change_theme`,
 * `set_companion_visible`) through the *same* store actions a user's own
 * click would call — never a separate "AI path" that could drift from
 * what actually happens on screen — then reports the result back to
 * Rust so the model's synthetic tool-results message is accurate.
 */
async function executeAppLevelTool(req: ToolActionRequest): Promise<unknown> {
  switch (req.tool) {
    case "open_app": {
      const appId = req.arguments.app_id as AppId;
      const instanceId = useWindowStore.getState().open(appId);
      return { opened: appId, instanceId };
    }
    case "change_theme": {
      const themeId = req.arguments.theme_id as ThemeId;
      await useThemeStore.getState().setTheme(themeId);
      await useSettingsStore.getState().update({ activeTheme: themeId });
      return { theme: themeId };
    }
    case "set_companion_visible": {
      const visible = Boolean(req.arguments.visible);
      await useSettingsStore.getState().update({ companionEnabled: visible });
      return { companionVisible: visible };
    }
    default:
      throw new Error(`Unknown app-level tool '${req.tool}'`);
  }
}

/** A pending confirmation prompt shown to the user before a tool with a
 * side effect runs — never executed silently, per the spec's permission
 * model. Mount once near the app root. */
export function ToolBridge() {
  const [pendingConfirm, setPendingConfirm] = useState<ToolConfirmRequest | null>(null);

  useEffect(() => {
    let unlistenAction: (() => void) | undefined;
    let unlistenConfirm: (() => void) | undefined;

    onAiToolAction(async (req) => {
      try {
        const result = await executeAppLevelTool(req);
        await reportToolActionResult(req.executionId, result);
      } catch (err) {
        await reportToolActionResult(req.executionId, {
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }).then((fn) => (unlistenAction = fn));

    onAiToolConfirm((req) => setPendingConfirm(req)).then((fn) => (unlistenConfirm = fn));

    return () => {
      unlistenAction?.();
      unlistenConfirm?.();
    };
  }, []);

  if (!pendingConfirm) return null;

  const respond = (approved: boolean) => {
    confirmToolExecution(pendingConfirm.executionId, approved).catch((err) =>
      console.error("Failed to respond to tool confirmation", err)
    );
    setPendingConfirm(null);
  };

  return (
    <div
      className="fixed inset-0 z-[999] flex items-center justify-center"
      style={{ background: "rgba(0,0,0,0.35)" }}
    >
      <div
        className="w-full max-w-sm rounded-2xl p-5 shadow-2xl"
        style={{ background: "var(--felix-surface)", border: "1px solid var(--felix-border)" }}
      >
        <h3 className="text-sm font-semibold mb-2" style={{ color: "var(--felix-text-primary)" }}>
          Felix wants to do something
        </h3>
        <p className="text-sm mb-1" style={{ color: "var(--felix-text-secondary)" }}>
          Run <code>{pendingConfirm.tool}</code>
          {Object.keys(pendingConfirm.arguments).length > 0 && (
            <>
              {" "}
              with{" "}
              <code className="break-all">{JSON.stringify(pendingConfirm.arguments)}</code>
            </>
          )}
          ?
        </p>
        <p className="text-xs mb-4" style={{ color: "var(--felix-text-muted)" }}>
          You can change which tools need confirmation in AI Settings.
        </p>
        <div className="flex gap-2 justify-end">
          <button
            onClick={() => respond(false)}
            className="text-sm px-3 py-1.5 rounded-lg"
            style={{ background: "var(--felix-surface-alt)", color: "var(--felix-text-primary)" }}
          >
            Deny
          </button>
          <button
            onClick={() => respond(true)}
            className="text-sm px-3 py-1.5 rounded-lg"
            style={{ background: "var(--felix-accent)", color: "white" }}
          >
            Allow
          </button>
        </div>
      </div>
    </div>
  );
}
