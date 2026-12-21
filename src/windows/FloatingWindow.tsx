import { Rnd } from "react-rnd";
import { Minus, Square, X, Copy } from "lucide-react";
import * as Icons from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ManagedWindow } from "@/types";
import { APP_REGISTRY } from "@/modules/registry";
import { useWindowStore } from "@/stores/windowStore";
import { ModuleContent } from "@/modules/ModuleContent";

interface Props {
  win: ManagedWindow;
}

/**
 * A single floating application window inside FELIX's own desktop canvas.
 * Built on react-rnd for drag + resize, wired into the window store so
 * position/size/z-order/minimized/maximized state is the single source of
 * truth other UI (Dock focus dot, taskbar-like indicators) reads from.
 */
export function FloatingWindow({ win }: Props) {
  const focus = useWindowStore((s) => s.focus);
  const close = useWindowStore((s) => s.close);
  const minimize = useWindowStore((s) => s.minimize);
  const toggleMaximize = useWindowStore((s) => s.toggleMaximize);
  const updateRect = useWindowStore((s) => s.updateRect);

  const def = APP_REGISTRY[win.appId];
  const TitleIcon = (Icons[def.icon as keyof typeof Icons] as LucideIcon) ?? Icons.AppWindow;

  if (win.minimized) return null;

  return (
    <Rnd
      size={{ width: win.rect.width, height: win.rect.height }}
      position={{ x: win.rect.x, y: win.rect.y }}
      minWidth={def.minSize?.width ?? 320}
      minHeight={def.minSize?.height ?? 240}
      bounds="parent"
      dragHandleClassName="felix-window-titlebar"
      disableDragging={win.maximized}
      enableResizing={!win.maximized}
      style={{
        zIndex: win.zIndex,
        // react-rnd's own default inline style sets `display: inline-block`,
        // which (inline styles beating classes) silently defeats the
        // `flex flex-col` Tailwind classes below. Without a real flex
        // container here, the title bar + content div just stack at their
        // natural content height instead of filling the window, leaving
        // blank space below shorter module content. Overriding display
        // here (our style prop is merged after react-rnd's own) restores
        // the flex layout the className already asks for.
        display: "flex",
        flexDirection: "column",
        border: win.focused ? "1px solid var(--felix-accent)" : "1px solid var(--felix-border)",
        boxShadow: win.focused
          ? "0 24px 70px -14px rgba(0,0,0,0.6), 0 0 0 1px rgba(212,162,76,0.15), 0 0 32px -8px rgba(212,162,76,0.25)"
          : undefined,
      }}
      onDragStop={(_, d) => updateRect(win.instanceId, { ...win.rect, x: d.x, y: d.y })}
      onResizeStop={(_, __, ref, _delta, pos) =>
        updateRect(win.instanceId, {
          x: pos.x,
          y: pos.y,
          width: parseInt(ref.style.width, 10),
          height: parseInt(ref.style.height, 10),
        })
      }
      onMouseDown={() => focus(win.instanceId)}
      className="pointer-events-auto rounded-2xl overflow-hidden flex flex-col shadow-window"
      data-felix-surface
    >
      {/* Frosted title bar: a warm gradient over a blurred room backdrop, so the
          window reads as a panel of light set into the 3D room rather than an
          opaque card floating on top of it. */}
      <div
        className="felix-window-titlebar flex items-center justify-between px-3 py-2.5 cursor-move select-none backdrop-blur-md"
        style={{
          background:
            "linear-gradient(180deg, rgba(212,162,76,0.14) 0%, var(--felix-surface) 70%)",
          borderBottom: "1px solid var(--felix-border)",
          opacity: win.focused ? 1 : 0.85,
        }}
        onDoubleClick={() => toggleMaximize(win.instanceId)}
      >
        <span className="flex items-center gap-2 min-w-0">
          <TitleIcon size={14} color="var(--felix-accent)" strokeWidth={2} className="shrink-0" />
          <span
            className="text-sm font-medium truncate"
            style={{ color: "var(--felix-text-primary)", fontFamily: "var(--felix-font-display)" }}
          >
            {win.title}
          </span>
        </span>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => minimize(win.instanceId)}
            className="w-6 h-6 rounded-md flex items-center justify-center transition-colors duration-150 hover:bg-[var(--felix-accent)]/15"
            aria-label="Minimize"
          >
            <Minus size={13} color="var(--felix-text-secondary)" />
          </button>
          <button
            onClick={() => toggleMaximize(win.instanceId)}
            className="w-6 h-6 rounded-md flex items-center justify-center transition-colors duration-150 hover:bg-[var(--felix-accent)]/15"
            aria-label={win.maximized ? "Restore" : "Maximize"}
          >
            {win.maximized ? (
              <Copy size={11} color="var(--felix-text-secondary)" />
            ) : (
              <Square size={11} color="var(--felix-text-secondary)" />
            )}
          </button>
          <button
            onClick={() => close(win.instanceId)}
            className="felix-window-close w-6 h-6 rounded-md flex items-center justify-center"
            aria-label="Close"
          >
            <X size={13} color="var(--felix-text-secondary)" />
          </button>
        </div>
      </div>
      <div className="flex-1 min-h-0" style={{ background: "var(--felix-bg)" }}>
        <ModuleContent appId={win.appId} />
      </div>
    </Rnd>
  );
}
