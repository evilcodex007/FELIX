import { useMemo, useState } from "react";
import {
  LayoutDashboard,
  CalendarRange,
  CalendarDays,
  CheckSquare,
  Flame,
  HeartPulse,
  Sparkles,
  GraduationCap,
  NotebookPen,
  Bell,
  BarChart3,
} from "lucide-react";
import { useLifeOsStore } from "@/stores/lifeosStore";
import "./lifeos.css";

import { DashboardSection } from "./sections/DashboardSection";
import { YearlyPlannerSection } from "./sections/YearlyPlannerSection";
import { CalendarSection } from "./sections/CalendarSection";
import { TasksSection } from "./sections/TasksSection";
import { HabitsSection } from "./sections/HabitsSection";
import { WellnessSection } from "./sections/WellnessSection";
import { SkincareSection } from "./sections/SkincareSection";
import { StudySection } from "./sections/StudySection";
import { JournalSection } from "./sections/JournalSection";
import { NotificationsSection } from "./sections/NotificationsSection";
import { AnalyticsSection } from "./sections/AnalyticsSection";

export type LifeOsSectionId =
  | "dashboard"
  | "yearly"
  | "calendar"
  | "tasks"
  | "habits"
  | "wellness"
  | "skincare"
  | "study"
  | "journal"
  | "notifications"
  | "analytics";

const SECTION_COMPONENTS: Record<LifeOsSectionId, React.ComponentType<{ onNavigate: (s: LifeOsSectionId) => void }>> = {
  dashboard: DashboardSection,
  yearly: YearlyPlannerSection,
  calendar: CalendarSection,
  tasks: TasksSection,
  habits: HabitsSection,
  wellness: WellnessSection,
  skincare: SkincareSection,
  study: StudySection,
  journal: JournalSection,
  notifications: NotificationsSection,
  analytics: AnalyticsSection,
};

const NAV: { id: LifeOsSectionId; label: string; icon: React.ElementType }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "yearly", label: "Yearly Planner", icon: CalendarRange },
  { id: "calendar", label: "Calendar", icon: CalendarDays },
  { id: "tasks", label: "Tasks", icon: CheckSquare },
  { id: "habits", label: "Habits", icon: Flame },
  { id: "wellness", label: "Wellness", icon: HeartPulse },
  { id: "skincare", label: "Skincare", icon: Sparkles },
  { id: "study", label: "Study Planner", icon: GraduationCap },
  { id: "journal", label: "Journal", icon: NotebookPen },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
];

export function LifeOsModule({
  initialSection = "dashboard",
}: {
  initialSection?: LifeOsSectionId;
} = {}) {
  const [section, setSection] = useState<LifeOsSectionId>(initialSection);
  const notifications = useLifeOsStore((s) => s.notifications);
  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.readAt && !n.dismissedAt).length,
    [notifications],
  );

  const Section = SECTION_COMPONENTS[section];

  return (
    <div className="lifeos-root h-full flex relative overflow-hidden">
      <aside
        className="w-[196px] flex-shrink-0 flex flex-col gap-1 p-3 lifeos-surface-2 overflow-y-auto lifeos-scroll"
        style={{ borderRight: "1px solid var(--felix-border)" }}
      >
        <div className="px-2 pt-2 pb-4">
          <div
            className="text-base font-display"
            style={{ color: "var(--felix-text-primary)", fontFamily: "var(--felix-font-display)" }}
          >
            LifeOS
          </div>
          <div className="text-[0.65rem] mt-0.5" style={{ color: "var(--felix-text-muted)" }}>
            Your whole life, one place
          </div>
        </div>
        {NAV.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setSection(id)}
            className={`lifeos-nav-item relative ${section === id ? "active" : ""}`}
          >
            <Icon size={16} />
            <span className="flex-1 text-left">{label}</span>
            {id === "notifications" && unreadCount > 0 && (
              <span
                className="text-[0.6rem] font-bold rounded-full w-4 h-4 flex items-center justify-center flex-shrink-0"
                style={{ background: "var(--felix-danger)", color: "white" }}
              >
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </button>
        ))}
      </aside>

      <main className="flex-1 min-w-0 overflow-y-auto lifeos-scroll">
        <div key={section} className="lifeos-fade-up p-7 min-h-full">
          <Section onNavigate={setSection} />
        </div>
      </main>
    </div>
  );
}

export function LifeOsWellnessEntryModule() {
  return <LifeOsModule initialSection="wellness" />;
}
