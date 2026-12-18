import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, MapPin, Trash2, CalendarX2 } from "lucide-react";
import { useLifeOsStore } from "@/stores/lifeosStore";
import {
  listCalendarOccurrences,
  type CalendarEventRecord,
  type CalendarOccurrence,
} from "@/services/lifeos";
import {
  Card,
  SectionHeader,
  SegmentedControl,
  GhostButton,
  PrimaryButton,
  Modal,
  FieldLabel,
  TextInput,
  TextArea,
  Select,
} from "../shared/ui";

type ViewMode = "month" | "week" | "day";

const CATEGORY_OPTIONS = [
  { value: "personal", label: "Personal" },
  { value: "event", label: "Event" },
  { value: "academic", label: "Academic" },
  { value: "milestone", label: "Milestone" },
  { value: "holiday", label: "Holiday" },
];
const CATEGORY_COLORS: Record<string, string> = {
  milestone: "var(--felix-accent)",
  holiday: "var(--felix-success)",
  academic: "#6b9bd1",
  personal: "var(--felix-primary)",
  event: "#9c8674",
};
const RECUR_OPTIONS = [
  { value: "none", label: "Does not repeat" },
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
];

function iso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function startOfWeek(d: Date): Date {
  const out = new Date(d);
  out.setDate(out.getDate() - out.getDay());
  out.setHours(0, 0, 0, 0);
  return out;
}
function monthCells(year: number, month: number): Date[] {
  const first = new Date(year, month, 1);
  const startOffset = first.getDay();
  const cells: Date[] = [];
  for (let i = 0; i < 42; i++) cells.push(new Date(year, month, 1 - startOffset + i));
  return cells;
}

function emptyEvent(startAt: string): CalendarEventRecord {
  return {
    id: crypto.randomUUID(),
    title: "",
    description: null,
    startAt,
    endAt: null,
    allDay: false,
    category: "personal",
    color: null,
    location: null,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "system",
    recurringRule: null,
    reminderMinutesBefore: null,
    createdAt: "",
  };
}

export function CalendarSection() {
  const selectedDate = useLifeOsStore((s) => s.selectedDate);
  const setSelectedDate = useLifeOsStore((s) => s.setSelectedDate);
  const upsertCalendarEvent = useLifeOsStore((s) => s.upsertCalendarEvent);
  const removeCalendarEvent = useLifeOsStore((s) => s.removeCalendarEvent);

  const [view, setView] = useState<ViewMode>("month");
  const [anchor, setAnchor] = useState<Date>(selectedDate ? new Date(selectedDate + "T00:00:00") : new Date());
  const [occurrences, setOccurrences] = useState<CalendarOccurrence[]>([]);
  const [editing, setEditing] = useState<CalendarEventRecord | null>(null);
  const [recurFreq, setRecurFreq] = useState("none");
  const [recurInterval, setRecurInterval] = useState("1");

  useEffect(() => {
    if (selectedDate) {
      setAnchor(new Date(selectedDate + "T00:00:00"));
      setView("day");
      setSelectedDate(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate]);

  const range = useMemo(() => {
    if (view === "day") {
      const s = new Date(anchor);
      s.setHours(0, 0, 0, 0);
      const e = new Date(s);
      e.setHours(23, 59, 59, 0);
      return { start: s, end: e };
    }
    if (view === "week") {
      const s = startOfWeek(anchor);
      const e = new Date(s);
      e.setDate(e.getDate() + 6);
      e.setHours(23, 59, 59, 0);
      return { start: s, end: e };
    }
    const s = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
    const e = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0, 23, 59, 59);
    // pad to full weeks so the grid below matches exactly.
    const padStart = new Date(s);
    padStart.setDate(padStart.getDate() - padStart.getDay());
    const padEnd = new Date(e);
    padEnd.setDate(padEnd.getDate() + (6 - padEnd.getDay()));
    return { start: padStart, end: padEnd };
  }, [view, anchor]);

  useEffect(() => {
    let cancelled = false;
    const fmt = (d: Date) =>
      `${iso(d)}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:00`;
    listCalendarOccurrences(fmt(range.start), fmt(range.end))
      .then((occ) => !cancelled && setOccurrences(occ))
      .catch((err) => console.error("Failed to load calendar occurrences", err));
    return () => {
      cancelled = true;
    };
  }, [range]);

  const occByDate = useMemo(() => {
    const map = new Map<string, CalendarOccurrence[]>();
    for (const occ of occurrences) {
      const key = occ.occurrenceStart.slice(0, 10);
      const list = map.get(key) ?? [];
      list.push(occ);
      map.set(key, list);
    }
    for (const list of map.values()) list.sort((a, b) => a.occurrenceStart.localeCompare(b.occurrenceStart));
    return map;
  }, [occurrences]);

  function step(delta: number) {
    const next = new Date(anchor);
    if (view === "day") next.setDate(next.getDate() + delta);
    else if (view === "week") next.setDate(next.getDate() + delta * 7);
    else next.setMonth(next.getMonth() + delta);
    setAnchor(next);
  }

  function openNewEvent(date: Date, hour?: number) {
    const d = new Date(date);
    if (hour !== undefined) d.setHours(hour, 0, 0, 0);
    setRecurFreq("none");
    setRecurInterval("1");
    setEditing(emptyEvent(`${iso(d)}T${hour !== undefined ? String(hour).padStart(2, "0") + ":00:00" : "09:00:00"}`));
  }

  function openEdit(occ: CalendarOccurrence) {
    const rule = occ.recurringRule ? JSON.parse(occ.recurringRule) : null;
    setRecurFreq(rule?.freq ?? "none");
    setRecurInterval(String(rule?.interval ?? 1));
    setEditing({ ...occ });
  }

  async function saveEditing() {
    if (!editing || !editing.title.trim()) return;
    const recurringRule =
      recurFreq === "none" ? null : JSON.stringify({ freq: recurFreq, interval: Number(recurInterval) || 1 });
    await upsertCalendarEvent({ ...editing, recurringRule });
    setEditing(null);
  }

  async function deleteEditing() {
    if (!editing) return;
    await removeCalendarEvent(editing.id);
    setEditing(null);
  }

  const todayIso = iso(new Date());
  const title =
    view === "day"
      ? anchor.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" })
      : view === "week"
        ? `Week of ${startOfWeek(anchor).toLocaleDateString(undefined, { month: "short", day: "numeric" })}`
        : anchor.toLocaleDateString(undefined, { month: "long", year: "numeric" });

  return (
    <div className="flex flex-col gap-5 h-full">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <SectionHeader eyebrow="Calendar" title={title} />
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1">
            <GhostButton onClick={() => step(-1)} aria-label="Previous"><ChevronLeft size={15} /></GhostButton>
            <GhostButton onClick={() => setAnchor(new Date())}>Today</GhostButton>
            <GhostButton onClick={() => step(1)} aria-label="Next"><ChevronRight size={15} /></GhostButton>
          </div>
          <SegmentedControl
            value={view}
            onChange={setView}
            options={[
              { value: "month", label: "Month" },
              { value: "week", label: "Week" },
              { value: "day", label: "Day" },
            ]}
          />
          <PrimaryButton onClick={() => openNewEvent(anchor)} className="flex items-center gap-1.5">
            <Plus size={14} /> New event
          </PrimaryButton>
        </div>
      </div>

      {view === "month" && (
        <Card level={1} className="p-4 flex-1 min-h-0">
          <div className="grid grid-cols-7 gap-1 h-full">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((w) => (
              <div key={w} className="text-[0.65rem] font-semibold text-center pb-1" style={{ color: "var(--felix-text-muted)" }}>
                {w}
              </div>
            ))}
            {monthCells(anchor.getFullYear(), anchor.getMonth()).map((d, idx) => {
              const key = iso(d);
              const dayOcc = occByDate.get(key) ?? [];
              const inMonth = d.getMonth() === anchor.getMonth();
              return (
                <button
                  key={idx}
                  onClick={() => {
                    setAnchor(d);
                    setView("day");
                  }}
                  className="rounded-lg p-1.5 text-left flex flex-col gap-0.5 overflow-hidden hover:brightness-110 transition-colors"
                  style={{
                    background: key === todayIso ? "var(--felix-surface-alt)" : "transparent",
                    border: key === todayIso ? "1px solid var(--felix-accent)" : "1px solid transparent",
                    opacity: inMonth ? 1 : 0.4,
                    minHeight: "5.2rem",
                  }}
                >
                  <span className="text-xs" style={{ color: "var(--felix-text-secondary)" }}>{d.getDate()}</span>
                  {dayOcc.slice(0, 3).map((o) => (
                    <span
                      key={o.id + o.occurrenceStart}
                      className="text-[0.6rem] truncate px-1 rounded"
                      style={{ background: CATEGORY_COLORS[o.category ?? "event"], color: "#1a1210" }}
                    >
                      {o.title}
                    </span>
                  ))}
                  {dayOcc.length > 3 && (
                    <span className="text-[0.58rem]" style={{ color: "var(--felix-text-muted)" }}>+{dayOcc.length - 3} more</span>
                  )}
                </button>
              );
            })}
          </div>
        </Card>
      )}

      {view === "week" && (
        <div className="grid grid-cols-7 gap-3 flex-1 min-h-0">
          {Array.from({ length: 7 }, (_, i) => {
            const d = new Date(startOfWeek(anchor));
            d.setDate(d.getDate() + i);
            const key = iso(d);
            const dayOcc = occByDate.get(key) ?? [];
            return (
              <Card key={key} level={1} className="p-3 flex flex-col gap-1.5 overflow-y-auto lifeos-scroll">
                <button
                  onClick={() => {
                    setAnchor(d);
                    setView("day");
                  }}
                  className="text-left mb-1"
                >
                  <div className="text-[0.65rem]" style={{ color: "var(--felix-text-muted)" }}>
                    {d.toLocaleDateString(undefined, { weekday: "short" })}
                  </div>
                  <div
                    className="text-sm font-semibold"
                    style={{ color: key === todayIso ? "var(--felix-accent)" : "var(--felix-text-primary)" }}
                  >
                    {d.getDate()}
                  </div>
                </button>
                {dayOcc.map((o) => (
                  <button
                    key={o.id + o.occurrenceStart}
                    onClick={() => openEdit(o)}
                    className="text-[0.68rem] text-left px-1.5 py-1 rounded-md truncate"
                    style={{ background: "var(--felix-surface-alt)", color: "var(--felix-text-secondary)" }}
                  >
                    {!o.allDay && <span style={{ color: "var(--felix-accent)" }}>{o.occurrenceStart.slice(11, 16)} </span>}
                    {o.title}
                  </button>
                ))}
              </Card>
            );
          })}
        </div>
      )}

      {view === "day" && (
        <Card level={1} className="p-0 flex-1 min-h-0 overflow-y-auto lifeos-scroll">
          <DayTimeline
            date={anchor}
            occurrences={occByDate.get(iso(anchor)) ?? []}
            onSlotClick={(hour) => openNewEvent(anchor, hour)}
            onEventClick={openEdit}
          />
        </Card>
      )}

      {editing && (
        <Modal title={editing.createdAt ? "Edit event" : "New event"} onClose={() => setEditing(null)} width="max-w-lg">
          <div className="flex flex-col gap-3">
            <div>
              <FieldLabel>Title</FieldLabel>
              <TextInput
                autoFocus
                value={editing.title}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                placeholder="What's happening?"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <FieldLabel>Starts</FieldLabel>
                <TextInput
                  type={editing.allDay ? "date" : "datetime-local"}
                  value={editing.allDay ? editing.startAt.slice(0, 10) : editing.startAt.slice(0, 16)}
                  onChange={(e) =>
                    setEditing({ ...editing, startAt: editing.allDay ? `${e.target.value}T00:00:00` : `${e.target.value}:00` })
                  }
                />
              </div>
              <div>
                <FieldLabel>Ends</FieldLabel>
                <TextInput
                  type={editing.allDay ? "date" : "datetime-local"}
                  value={(editing.endAt ?? "").slice(0, editing.allDay ? 10 : 16)}
                  onChange={(e) =>
                    setEditing({ ...editing, endAt: e.target.value ? (editing.allDay ? `${e.target.value}T23:59:00` : `${e.target.value}:00`) : null })
                  }
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs" style={{ color: "var(--felix-text-secondary)" }}>
              <input
                type="checkbox"
                className="lifeos-checkbox"
                checked={editing.allDay}
                onChange={(e) => setEditing({ ...editing, allDay: e.target.checked })}
              />
              All day
            </label>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <FieldLabel>Category</FieldLabel>
                <Select value={editing.category ?? "personal"} onChange={(v) => setEditing({ ...editing, category: v })} options={CATEGORY_OPTIONS} />
              </div>
              <div>
                <FieldLabel>Repeats</FieldLabel>
                <Select value={recurFreq} onChange={setRecurFreq} options={RECUR_OPTIONS} />
              </div>
            </div>
            {recurFreq !== "none" && (
              <div>
                <FieldLabel>Every</FieldLabel>
                <div className="flex items-center gap-2">
                  <TextInput type="number" min={1} value={recurInterval} onChange={(e) => setRecurInterval(e.target.value)} className="w-20" />
                  <span className="text-xs" style={{ color: "var(--felix-text-muted)" }}>
                    {recurFreq === "daily" ? "day(s)" : recurFreq === "weekly" ? "week(s)" : recurFreq === "monthly" ? "month(s)" : "year(s)"}
                  </span>
                </div>
              </div>
            )}
            <div>
              <FieldLabel>Location</FieldLabel>
              <TextInput
                value={editing.location ?? ""}
                onChange={(e) => setEditing({ ...editing, location: e.target.value || null })}
                placeholder="Optional"
              />
            </div>
            <div>
              <FieldLabel>Notes</FieldLabel>
              <TextArea
                rows={2}
                value={editing.description ?? ""}
                onChange={(e) => setEditing({ ...editing, description: e.target.value || null })}
              />
            </div>
            <div className="flex items-center justify-between mt-2">
              {editing.createdAt ? (
                <GhostButton onClick={deleteEditing} className="flex items-center gap-1.5" style={{ color: "var(--felix-danger)" }}>
                  <Trash2 size={13} /> Delete
                </GhostButton>
              ) : (
                <span />
              )}
              <PrimaryButton onClick={saveEditing}>Save event</PrimaryButton>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

function DayTimeline({
  date,
  occurrences,
  onSlotClick,
  onEventClick,
}: {
  date: Date;
  occurrences: CalendarOccurrence[];
  onSlotClick: (hour: number) => void;
  onEventClick: (occ: CalendarOccurrence) => void;
}) {
  const allDay = occurrences.filter((o) => o.allDay);
  const timed = occurrences.filter((o) => !o.allDay);
  const isToday = iso(date) === iso(new Date());
  const now = new Date();
  const nowOffset = now.getHours() * 48 + (now.getMinutes() / 60) * 48;

  const isEmptyDay = occurrences.length === 0;

  return (
    <div className="relative">
      {isEmptyDay && (
        <div
          className="flex items-center gap-2 px-4 py-2.5 text-xs"
          style={{ borderBottom: "1px solid var(--felix-border)", color: "var(--felix-text-muted)" }}
        >
          <CalendarX2 size={14} />
          Nothing scheduled yet — click any hour below to add an event.
        </div>
      )}
      {allDay.length > 0 && (
        <div className="flex flex-wrap gap-1.5 px-4 py-2" style={{ borderBottom: "1px solid var(--felix-border)" }}>
          {allDay.map((o) => (
            <button
              key={o.id + o.occurrenceStart}
              onClick={() => onEventClick(o)}
              className="text-xs px-2 py-1 rounded-md"
              style={{ background: CATEGORY_COLORS[o.category ?? "event"], color: "#1a1210" }}
            >
              {o.title}
            </button>
          ))}
        </div>
      )}
      <div className="relative">
        {Array.from({ length: 24 }, (_, hour) => (
          <div
            key={hour}
            onClick={() => onSlotClick(hour)}
            className="flex items-start gap-3 px-4 cursor-pointer hover:bg-white/[0.02]"
            style={{ height: "48px", borderBottom: "1px solid var(--felix-border)" }}
          >
            <div className="text-[0.65rem] w-12 pt-1 flex-shrink-0" style={{ color: "var(--felix-text-muted)" }}>
              {hour === 0 ? "12 AM" : hour < 12 ? `${hour} AM` : hour === 12 ? "12 PM" : `${hour - 12} PM`}
            </div>
          </div>
        ))}
        {isToday && (
          <div className="absolute left-0 right-0 flex items-center gap-1 pointer-events-none" style={{ top: `${nowOffset}px` }}>
            <div className="w-2 h-2 rounded-full ml-12" style={{ background: "var(--felix-danger)" }} />
            <div className="flex-1 h-px" style={{ background: "var(--felix-danger)" }} />
          </div>
        )}
        {timed.map((o) => {
          const start = new Date(o.occurrenceStart);
          const end = o.occurrenceEnd ? new Date(o.occurrenceEnd) : new Date(start.getTime() + 30 * 60000);
          const top = start.getHours() * 48 + (start.getMinutes() / 60) * 48;
          const height = Math.max(20, ((end.getTime() - start.getTime()) / 3_600_000) * 48);
          return (
            <button
              key={o.id + o.occurrenceStart}
              onClick={() => onEventClick(o)}
              className="absolute left-16 right-4 rounded-lg px-2.5 py-1 text-left overflow-hidden"
              style={{
                top: `${top}px`,
                height: `${height}px`,
                background: CATEGORY_COLORS[o.category ?? "event"],
                color: "#1a1210",
              }}
            >
              <div className="text-xs font-semibold truncate">{o.title}</div>
              {o.location && (
                <div className="text-[0.62rem] flex items-center gap-0.5 truncate opacity-80">
                  <MapPin size={9} /> {o.location}
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
