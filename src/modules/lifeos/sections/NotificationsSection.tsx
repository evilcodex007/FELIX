import { useMemo, useState } from "react";
import { Bell, BellOff, Check, X, Clock } from "lucide-react";
import { useLifeOsStore } from "@/stores/lifeosStore";
import { Card, SectionHeader, EmptyState, Chip, GhostButton } from "../shared/ui";

const CATEGORIES = ["all", "general", "task", "event", "habit", "water", "study"];

export function NotificationsSection() {
  const notifications = useLifeOsStore((s) => s.notifications);
  const markRead = useLifeOsStore((s) => s.markNotificationRead);
  const dismiss = useLifeOsStore((s) => s.dismissNotificationAction);
  const markAllRead = useLifeOsStore((s) => s.markAllNotificationsRead);

  const [category, setCategory] = useState("all");
  const [showDismissed, setShowDismissed] = useState(false);

  const filtered = useMemo(() => {
    let list = notifications;
    if (!showDismissed) list = list.filter((n) => !n.dismissedAt);
    if (category !== "all") list = list.filter((n) => n.category === category);
    return list;
  }, [notifications, category, showDismissed]);

  const unreadCount = notifications.filter((n) => !n.readAt && !n.dismissedAt).length;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <SectionHeader eyebrow="Stay on top of it" title="Notifications" subtitle="Every real desktop notification FELIX has sent you." />
        {unreadCount > 0 && (
          <GhostButton onClick={markAllRead} className="flex items-center gap-1.5">
            <Check size={13} /> Mark all read
          </GhostButton>
        )}
      </div>

      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          {CATEGORIES.map((c) => (
            <Chip key={c} active={category === c} onClick={() => setCategory(c)}>
              {c}
            </Chip>
          ))}
        </div>
        <label className="flex items-center gap-2 text-xs" style={{ color: "var(--felix-text-muted)" }}>
          <input type="checkbox" className="lifeos-checkbox" checked={showDismissed} onChange={(e) => setShowDismissed(e.target.checked)} />
          Show dismissed
        </label>
      </div>

      <Card level={1} className="p-3">
        {filtered.length === 0 ? (
          <EmptyState icon={BellOff} title="All caught up" subtitle="Nothing waiting for your attention." />
        ) : (
          <div className="flex flex-col divide-y" style={{ borderColor: "var(--felix-border)" }}>
            {filtered.map((n) => (
              <div key={n.id} className="flex items-start gap-3 py-3 px-2">
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5"
                  style={{ background: n.readAt ? "var(--felix-surface-alt)" : "var(--felix-primary)" }}
                >
                  <Bell size={13} color={n.readAt ? "var(--felix-text-muted)" : "white"} />
                </div>
                <div className="flex-1 min-w-0" onClick={() => !n.readAt && markRead(n.id)}>
                  <div className="text-sm" style={{ color: n.readAt ? "var(--felix-text-secondary)" : "var(--felix-text-primary)" }}>
                    {n.title}
                  </div>
                  {n.body && (
                    <div className="text-xs mt-0.5 truncate" style={{ color: "var(--felix-text-muted)" }}>{n.body}</div>
                  )}
                  <div className="flex items-center gap-2 mt-1">
                    <Clock size={10} color="var(--felix-text-muted)" />
                    <span className="text-[0.62rem]" style={{ color: "var(--felix-text-muted)" }}>
                      {n.createdAt.replace("T", " ").slice(0, 16)}
                    </span>
                    <Chip>{n.category}</Chip>
                  </div>
                </div>
                {!n.dismissedAt && (
                  <button onClick={() => dismiss(n.id)} className="flex-shrink-0">
                    <X size={14} color="var(--felix-text-muted)" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
