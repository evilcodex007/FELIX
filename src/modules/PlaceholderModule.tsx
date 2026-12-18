import * as Icons from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { AppId } from "@/types";
import { APP_REGISTRY } from "./registry";

/**
 * Honest placeholder for modules not yet implemented. Per the spec's rule
 * against dead buttons / fake functionality, this is clearly labeled as
 * unfinished rather than presenting fake content as a working feature —
 * but "honest" and "generic dev-stub box" are different things, so this
 * still gets the same depth/glow/typography treatment as a finished
 * screen rather than a bare icon-title-text stack.
 */
export function PlaceholderModule({ appId }: { appId: AppId }) {
  const app = APP_REGISTRY[appId];
  const Icon = (Icons[app.icon as keyof typeof Icons] as LucideIcon) ?? Icons.AppWindow;

  return (
    <div className="relative h-full flex flex-col items-center justify-center text-center px-10 gap-4 overflow-hidden">
      <div
        aria-hidden
        className="absolute rounded-full"
        style={{
          width: 420,
          height: 420,
          background: "radial-gradient(circle, var(--felix-accent) 0%, transparent 70%)",
          opacity: 0.12,
          filter: "blur(10px)",
        }}
      />
      <div className="relative felix-empty-state">
        <div className="felix-empty-state__icon" style={{ width: 72, height: 72 }}>
          <Icon size={32} color="var(--felix-accent)" strokeWidth={1.5} />
        </div>
        <h2 className="felix-heading text-2xl" style={{ color: "var(--felix-text-primary)" }}>
          {app.title}
        </h2>
        <p className="text-sm max-w-xs" style={{ color: "var(--felix-text-secondary)" }}>
          {app.description}
        </p>
        <span
          className="felix-eyebrow mt-1 px-3 py-1.5 rounded-full"
          style={{
            background: "var(--felix-surface-alt)",
            border: "1px solid var(--felix-border)",
            boxShadow: "var(--felix-shadow-soft)",
          }}
        >
          On the roadmap — Phase {app.phase}
        </span>
      </div>
    </div>
  );
}
