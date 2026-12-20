import type { ReactNode } from "react";
import { Music } from "lucide-react";
import type { TrackRecord } from "@/services/music";

export {
  Modal,
  FieldLabel,
  TextInput,
  TextArea,
  Select,
  PrimaryButton,
  GhostButton,
  SegmentedControl,
  ProgressRing,
} from "@/modules/lifeos/shared/ui";

export function MusicSurface({
  level = 1,
  interactive = false,
  className = "",
  children,
  ...rest
}: {
  level?: 1 | 2;
  interactive?: boolean;
  className?: string;
  children: ReactNode;
} & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`music-surface-${level} ${interactive ? "music-surface-interactive" : ""} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

export function MusicSectionHeader({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        {eyebrow && <div className="felix-eyebrow mb-1">{eyebrow}</div>}
        <h2 className="felix-heading text-xl">{title}</h2>
        {subtitle && (
          <p className="text-xs mt-1" style={{ color: "var(--felix-text-muted)" }}>
            {subtitle}
          </p>
        )}
      </div>
      {action && <div className="flex-shrink-0">{action}</div>}
    </div>
  );
}

export function MusicEmptyState({
  icon: Icon = Music,
  title,
  subtitle,
  action,
}: {
  icon?: React.ElementType;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="felix-empty-state music-fade-up">
      <div className="felix-empty-state__icon">
        <Icon size={26} strokeWidth={1.5} />
      </div>
      <div className="felix-heading text-base">{title}</div>
      {subtitle && <div className="text-xs max-w-xs" style={{ color: "var(--felix-text-muted)" }}>{subtitle}</div>}
      {action}
    </div>
  );
}

export function MusicChip({
  children,
  active,
  onClick,
}: {
  children: ReactNode;
  active?: boolean;
  onClick?: () => void;
}) {
  const Tag = onClick ? "button" : "span";
  return (
    <Tag onClick={onClick} className={`music-chip ${active ? "active" : ""}`}>
      {children}
    </Tag>
  );
}

export function TrackArt({ track, size = 40 }: { track: TrackRecord; size?: number }) {
  return (
    <div className="music-art" style={{ width: size }}>
      <Music size={Math.round(size * 0.42)} strokeWidth={1.4} />
    </div>
  );
}

/** Formats seconds as `m:ss`; `null`/`NaN` (metadata FELIX genuinely
 * couldn't read, or not yet loaded) renders as "--:--" rather than "0:00",
 * which would misleadingly look like a real zero-length track. */
export function formatDuration(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return "--:--";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, "0")}`;
}
