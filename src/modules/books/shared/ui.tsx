import type { ReactNode } from "react";
import { BookOpen } from "lucide-react";
import { convertFileSrc } from "@tauri-apps/api/core";
import type { BookRecord } from "@/services/books";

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

export function BookSurface({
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
      className={`book-surface-${level} ${interactive ? "book-surface-interactive" : ""} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}

export function BooksSectionHeader({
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

export function BooksEmptyState({
  icon: Icon = BookOpen,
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
    <div className="felix-empty-state books-fade-up">
      <div className="felix-empty-state__icon">
        <Icon size={26} strokeWidth={1.5} />
      </div>
      <div className="felix-heading text-base">{title}</div>
      {subtitle && <div className="text-xs max-w-xs" style={{ color: "var(--felix-text-muted)" }}>{subtitle}</div>}
      {action}
    </div>
  );
}

export function BookChip({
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
    <Tag onClick={onClick} className={`book-chip ${active ? "active" : ""}`}>
      {children}
    </Tag>
  );
}

export const STATUS_LABELS: Record<string, string> = {
  want_to_read: "Want to Read",
  reading: "Currently Reading",
  completed: "Completed",
  on_hold: "On Hold",
  dnf: "Did Not Finish",
};

export function BookCover({ book, size = "md" }: { book: BookRecord; size?: "sm" | "md" | "lg" }) {
  const cover = book.file?.coverPath;
  return (
    <div className="book-cover" style={size === "sm" ? { width: 72 } : size === "lg" ? { width: 180 } : undefined}>
      {cover ? (
        <img src={convertFileSrc(cover)} alt={book.title} />
      ) : (
        <div className="book-cover-placeholder">
          <BookOpen size={size === "lg" ? 28 : 18} strokeWidth={1.4} style={{ color: "var(--felix-accent)", opacity: 0.8 }} />
          <div className="book-cover-title">{book.title}</div>
          {book.author && <div className="book-cover-author">{book.author}</div>}
        </div>
      )}
    </div>
  );
}

export function ReadingProgressBar({ percent }: { percent: number }) {
  return (
    <div className="book-progress-bar">
      <span style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} />
    </div>
  );
}
