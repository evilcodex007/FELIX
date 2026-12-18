import { type ReactNode, type ButtonHTMLAttributes } from "react";
import { X, ChevronDown } from "lucide-react";

export function Card({
  level = 1,
  interactive = false,
  className = "",
  children,
  ...rest
}: {
  level?: 1 | 2 | 3;
  interactive?: boolean;
  className?: string;
  children: ReactNode;
} & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`lifeos-surface-${level} rounded-2xl ${interactive ? "lifeos-card-interactive" : ""} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

export function SectionHeader({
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
        {eyebrow && (
          <div
            className="text-[0.68rem] font-semibold uppercase tracking-[0.14em] mb-1"
            style={{ color: "var(--felix-accent)" }}
          >
            {eyebrow}
          </div>
        )}
        <h2
          className="text-xl font-display"
          style={{ color: "var(--felix-text-primary)", fontFamily: "var(--felix-font-display)" }}
        >
          {title}
        </h2>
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

export function EmptyState({
  icon: Icon,
  title,
  subtitle,
  action,
}: {
  icon: React.ElementType;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="lifeos-fade-up flex flex-col items-center justify-center text-center gap-3 py-12 px-6">
      <div
        className="w-14 h-14 rounded-2xl flex items-center justify-center lifeos-surface-2 lifeos-empty-icon"
        style={{ color: "var(--felix-accent)" }}
      >
        <Icon size={26} strokeWidth={1.5} />
      </div>
      <div>
        <div className="text-sm font-medium" style={{ color: "var(--felix-text-primary)" }}>
          {title}
        </div>
        {subtitle && (
          <div className="text-xs mt-1 max-w-xs" style={{ color: "var(--felix-text-muted)" }}>
            {subtitle}
          </div>
        )}
      </div>
      {action}
    </div>
  );
}

export function Chip({
  children,
  color,
  active,
  onClick,
}: {
  children: ReactNode;
  color?: string;
  active?: boolean;
  onClick?: () => void;
}) {
  const Tag = onClick ? "button" : "span";
  return (
    <Tag
      onClick={onClick}
      className="lifeos-chip"
      style={
        active
          ? {
              background: "var(--felix-primary)",
              borderColor: "var(--felix-primary)",
              color: "var(--felix-text-primary)",
            }
          : color
            ? { borderColor: color, color }
            : undefined
      }
    >
      {children}
    </Tag>
  );
}

const PRIORITY_COLORS: Record<string, string> = {
  urgent: "var(--felix-danger)",
  high: "#e08a4a",
  medium: "var(--felix-accent)",
  low: "var(--felix-success)",
  normal: "var(--felix-accent)",
};

export function PriorityBadge({ priority }: { priority: string }) {
  const color = PRIORITY_COLORS[priority.toLowerCase()] ?? "var(--felix-text-muted)";
  return (
    <span
      className="inline-flex items-center gap-1 text-[0.65rem] font-semibold uppercase tracking-wide"
      style={{ color }}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: color }} />
      {priority}
    </span>
  );
}

export function PrimaryButton({
  className = "",
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={`felix-focus-ring px-4 py-2 rounded-xl text-sm font-medium transition-all duration-150 active:scale-[0.97] hover:brightness-110 hover:-translate-y-0.5 disabled:opacity-50 disabled:pointer-events-none ${className}`}
      style={{
        background: "linear-gradient(135deg, var(--felix-primary) 0%, var(--felix-primary-hover) 100%)",
        color: "var(--felix-text-primary)",
        boxShadow: "0 8px 20px -10px rgba(0,0,0,0.6)",
      }}
      {...rest}
    >
      {children}
    </button>
  );
}

export function GhostButton({
  className = "",
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={`px-3.5 py-1.5 rounded-xl text-sm transition-colors disabled:opacity-50 disabled:pointer-events-none ${className}`}
      style={{
        background: "var(--felix-surface-alt)",
        border: "1px solid var(--felix-border)",
        color: "var(--felix-text-secondary)",
      }}
      {...rest}
    >
      {children}
    </button>
  );
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div
      className="inline-flex p-1 rounded-xl gap-1"
      style={{ background: "var(--felix-surface-alt)", border: "1px solid var(--felix-border)" }}
    >
      {options.map((opt) => (
        <button
          key={opt.value}
          onClick={() => onChange(opt.value)}
          className="px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
          style={
            value === opt.value
              ? { background: "var(--felix-primary)", color: "var(--felix-text-primary)" }
              : { color: "var(--felix-text-secondary)" }
          }
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export function ProgressRing({
  progress,
  size = 56,
  strokeWidth = 6,
  label,
}: {
  progress: number; // 0..1
  size?: number;
  strokeWidth?: number;
  label?: ReactNode;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(1, progress));
  const offset = circumference * (1 - clamped);
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          className="lifeos-ring-track"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
        />
        <circle
          className="lifeos-ring-progress"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      {label && <div className="absolute inset-0 flex items-center justify-center text-xs font-semibold" style={{ color: "var(--felix-text-primary)" }}>{label}</div>}
    </div>
  );
}

export function Modal({
  title,
  onClose,
  children,
  width = "max-w-md",
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  width?: string;
}) {
  return (
    <div
      className="absolute inset-0 z-50 flex items-center justify-center p-6 lifeos-fade-up"
      style={{ background: "rgba(10,6,6,0.55)", backdropFilter: "blur(2px)" }}
      onClick={onClose}
    >
      <div
        className={`lifeos-surface-3 lifeos-pop w-full ${width} rounded-2xl p-5 max-h-full overflow-y-auto lifeos-scroll`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-display" style={{ color: "var(--felix-text-primary)", fontFamily: "var(--felix-font-display)" }}>
            {title}
          </h3>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-white/10"
            aria-label="Close"
          >
            <X size={15} color="var(--felix-text-secondary)" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function FieldLabel({ children }: { children: ReactNode }) {
  return (
    <label
      className="block text-[0.7rem] font-semibold uppercase tracking-wide mb-1.5"
      style={{ color: "var(--felix-text-muted)" }}
    >
      {children}
    </label>
  );
}

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const { className = "", ...rest } = props;
  return (
    <input
      className={`w-full px-3 py-2 rounded-lg text-sm outline-none focus:ring-1 ${className}`}
      style={{
        background: "var(--felix-surface-alt)",
        border: "1px solid var(--felix-border)",
        color: "var(--felix-text-primary)",
      }}
      {...rest}
    />
  );
}

export function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const { className = "", ...rest } = props;
  return (
    <textarea
      className={`w-full px-3 py-2 rounded-lg text-sm outline-none focus:ring-1 resize-none ${className}`}
      style={{
        background: "var(--felix-surface-alt)",
        border: "1px solid var(--felix-border)",
        color: "var(--felix-text-primary)",
      }}
      {...rest}
    />
  );
}

export function Select({
  value,
  onChange,
  options,
  className = "",
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  className?: string;
}) {
  return (
    <div className={`relative ${className}`}>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full appearance-none px-3 py-2 pr-8 rounded-lg text-sm outline-none cursor-pointer"
        style={{
          background: "var(--felix-surface-alt)",
          border: "1px solid var(--felix-border)",
          color: "var(--felix-text-primary)",
          colorScheme: "dark",
        }}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown
        size={14}
        className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
        style={{ color: "var(--felix-text-muted)" }}
      />
    </div>
  );
}
