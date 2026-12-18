import { useEffect, useMemo } from "react";
import { Flame, BookOpen, Clock, Hash } from "lucide-react";
import { useBooksStore } from "@/stores/booksStore";
import { BooksSectionHeader, BookSurface, BooksEmptyState } from "../shared/ui";

function formatDuration(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  if (hours === 0 && minutes === 0) return "0m";
  if (hours === 0) return `${minutes}m`;
  return `${hours}h ${minutes}m`;
}

export function StatsSection() {
  const stats = useBooksStore((s) => s.stats);
  const refreshStats = useBooksStore((s) => s.refreshStats);

  useEffect(() => {
    void refreshStats();
  }, [refreshStats]);

  const maxMonthly = useMemo(
    () => Math.max(1, ...(stats?.monthlyBooksCompleted.map((m) => m.count) ?? [1])),
    [stats],
  );

  if (!stats) {
    return (
      <div className="max-w-5xl">
        <BooksSectionHeader eyebrow="Your reading, by the numbers" title="Reading Statistics" />
        <BookSurface className="p-6 mt-4">
          <BooksEmptyState title="Loading your statistics…" />
        </BookSurface>
      </div>
    );
  }

  const hasAnyData = stats.totalBooks > 0;

  return (
    <div className="flex flex-col gap-8 max-w-5xl">
      <BooksSectionHeader
        eyebrow="Your reading, by the numbers"
        title="Reading Statistics"
        subtitle="Everything here comes from your own library and reading sessions — nothing is estimated or invented."
      />

      {!hasAnyData ? (
        <BookSurface className="p-6">
          <BooksEmptyState
            icon={BookOpen}
            title="No reading activity yet"
            subtitle="Import or add a book, start reading, and your statistics will appear here."
          />
        </BookSurface>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <StatTile icon={BookOpen} label="Books completed" value={stats.completedBooks} />
            <StatTile icon={Hash} label="Pages read" value={stats.totalPagesRead.toLocaleString()} />
            <StatTile icon={Clock} label="Time reading" value={formatDuration(stats.totalReadingSeconds)} />
            <StatTile icon={Flame} label="Current streak" value={`${stats.currentStreakDays} day${stats.currentStreakDays === 1 ? "" : "s"}`} />
          </div>

          <section>
            <h3 className="felix-heading text-sm mb-3">Books completed per month</h3>
            {stats.monthlyBooksCompleted.length === 0 ? (
              <p className="text-xs" style={{ color: "var(--felix-text-muted)" }}>
                No completed books with a recorded completion date yet.
              </p>
            ) : (
              <BookSurface className="p-5">
                <div className="flex items-end gap-3 h-32">
                  {stats.monthlyBooksCompleted
                    .slice()
                    .reverse()
                    .map((m) => (
                      <div key={m.month} className="flex-1 flex flex-col items-center justify-end gap-1.5">
                        <div
                          className="w-full rounded-t"
                          style={{
                            height: `${(m.count / maxMonthly) * 100}%`,
                            minHeight: 4,
                            background: "linear-gradient(180deg, var(--felix-accent), var(--felix-primary-hover))",
                          }}
                        />
                        <div className="text-[0.6rem]" style={{ color: "var(--felix-text-muted)" }}>
                          {m.month.slice(5)}
                        </div>
                      </div>
                    ))}
                </div>
              </BookSurface>
            )}
          </section>

          <div className="grid sm:grid-cols-2 gap-6">
            <section>
              <h3 className="felix-heading text-sm mb-3">Favourite genres</h3>
              {stats.favouriteGenres.length === 0 ? (
                <p className="text-xs" style={{ color: "var(--felix-text-muted)" }}>
                  Add a genre to your books to see this.
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {stats.favouriteGenres.map((g) => (
                    <BarRow key={g.name} name={g.name} count={g.count} max={stats.favouriteGenres[0].count} />
                  ))}
                </div>
              )}
            </section>
            <section>
              <h3 className="felix-heading text-sm mb-3">Frequent authors</h3>
              {stats.frequentAuthors.length === 0 ? (
                <p className="text-xs" style={{ color: "var(--felix-text-muted)" }}>
                  Not enough data yet.
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {stats.frequentAuthors.map((a) => (
                    <BarRow key={a.name} name={a.name} count={a.count} max={stats.frequentAuthors[0].count} />
                  ))}
                </div>
              )}
            </section>
          </div>

          {stats.annualGoalProgress && (
            <BookSurface className="p-5">
              <h3 className="felix-heading text-sm mb-2">This year's reading goal</h3>
              <div className="text-sm" style={{ color: "var(--felix-text-secondary)" }}>
                {stats.annualGoalProgress.progress} of {stats.annualGoalProgress.target} books —{" "}
                {Math.round((stats.annualGoalProgress.progress / stats.annualGoalProgress.target) * 100)}% there.
              </div>
            </BookSurface>
          )}
        </>
      )}
    </div>
  );
}

function StatTile({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string | number }) {
  return (
    <BookSurface className="p-4 flex flex-col gap-2">
      <Icon size={16} style={{ color: "var(--felix-accent)" }} />
      <div className="felix-heading text-xl">{value}</div>
      <div className="text-[0.7rem]" style={{ color: "var(--felix-text-muted)" }}>
        {label}
      </div>
    </BookSurface>
  );
}

function BarRow({ name, count, max }: { name: string; count: number; max: number }) {
  return (
    <div>
      <div className="flex justify-between text-xs mb-1">
        <span style={{ color: "var(--felix-text-secondary)" }}>{name}</span>
        <span style={{ color: "var(--felix-text-muted)" }}>{count}</span>
      </div>
      <div className="book-progress-bar">
        <span style={{ width: `${(count / max) * 100}%` }} />
      </div>
    </div>
  );
}
