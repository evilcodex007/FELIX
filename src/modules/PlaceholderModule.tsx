import * as Icons from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { AppId } from "@/types";
import { APP_REGISTRY } from "./registry";

/**
 * Honest placeholder for modules not yet implemented. Per the spec's rule
 * against dead buttons / fake functionality, this is clearly labeled as
 * unfinished rather than presenting fake content as a working feature.
 */
export function PlaceholderModule({ appId }: { appId: AppId }) {
  const app = APP_REGISTRY[appId];
  const Icon = (Icons[app.icon as keyof typeof Icons] as LucideIcon) ?? Icons.AppWindow;

  return (
    <div className="h-full flex flex-col items-center justify-center text-center px-10 gap-3">
      <div
        className="w-16 h-16 rounded-2xl flex items-center justify-center mb-2"
        style={{ background: "var(--felix-surface-alt)", border: "1px solid var(--felix-border)" }}
      >
        <Icon size={28} color="var(--felix-accent)" strokeWidth={1.5} />
      </div>
      <h2 className="text-lg font-semibold" style={{ color: "var(--felix-text-primary)" }}>
        {app.title}
      </h2>
      <p className="text-sm max-w-xs" style={{ color: "var(--felix-text-secondary)" }}>
        {app.description}
      </p>
      <span
        className="mt-2 text-xs px-3 py-1 rounded-full"
        style={{
          background: "var(--felix-surface-alt)",
          color: "var(--felix-text-muted)",
          border: "1px solid var(--felix-border)",
        }}
      >
        Coming in Phase {app.phase} — not yet implemented
      </span>
    </div>
  );
}
