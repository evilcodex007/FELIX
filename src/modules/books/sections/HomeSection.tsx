import { useMemo, useState } from "react";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import {
  BookOpen,
  FolderOpen,
  Compass,
  NotebookPen,
  BarChart3,
  Clock,
} from "lucide-react";
import { useBooksStore } from "@/stores/booksStore";
import type { BookRecord } from "@/services/books";
import {
  BooksSectionHeader,
  BookCover,
  ReadingProgressBar,
  BooksEmptyState,
  BookSurface,
  PrimaryButton,
  GhostButton,
  STATUS_LABELS,
} from "../shared/ui";
import type { BooksSectionProps } from "../types";

function greeting(): string {
  const h = new Date().getHours();
  if (h < 5) return "Burning the midnight oil";
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

export function HomeSection({ onOpenBook, onShowDetail, onNavigate }: BooksSectionProps) {
  const books = useBooksStore((s) => s.books);
  const shelves = useBooksStore((s) => s.shelves);
  const stats = useBooksStore((s) => s.stats);
  const importFiles = useBooksStore((s) => s.importFiles);
  const [importing, setImporting] = useState(false);

  const continueReading = useMemo(
    () =>
      books
        .filter((b) => b.status === "reading" && b.file)
        .sort((a, b) => (b.progress?.lastReadAt || "").localeCompare(a.progress?.lastReadAt || ""))
        .slice(0, 6),
    [books],
  );

  const recentlyAdded = useMemo(
    () => books.slice().sort((a, b) => b.addedAt.localeCompare(a.addedAt)).slice(0, 8),
    [books],
  );

  const favourites = useMemo(() => books.filter((b) => b.favorite).slice(0, 8), [books]);

  const todayLabel = useMemo(
    () => new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }),
    [],
  );

  async function handleImportClick() {
    const selected = await openDialog({
      multiple: true,
      filters: [{ name: "PDF", extensions: ["pdf"] }],
      title: "Import PDFs into your library",
    });
    if (!selected) return;
    const paths = Array.isArray(selected) ? selected : [selected];
    setImporting(true);
    try {
      await importFiles(paths);
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="flex flex-col gap-8 max-w-6xl">
      <div>
        <div className="felix-eyebrow mb-1">{todayLabel}</div>
        <h1 className="felix-heading text-3xl mb-2">
          {greeting()} — welcome to your little library.
        </h1>
        <p className="text-sm" style={{ color: "var(--felix-text-secondary)" }}>
          {stats
            ? `${stats.totalBooks} book${stats.totalBooks === 1 ? "" : "s"} in your library · ${stats.currentlyReading} in progress${
                stats.currentStreakDays > 0 ? ` · ${stats.currentStreakDays}-day reading streak` : ""
              }`
            : "Your reading life, all in one cozy place."}
        </p>
      </div>

      {/* Quick actions */}
      <div className="flex flex-wrap gap-3">
        <PrimaryButton onClick={handleImportClick} disabled={importing}>
          <FolderOpen size={15} className="inline mr-1.5 -mt-0.5" />
          {importing ? "Importing…" : "Import PDF"}
        </PrimaryButton>
        <GhostButton onClick={() => onNavigate("discovery")}>
          <Compass size={14} className="inline mr-1.5 -mt-0.5" />
          Discover books
        </GhostButton>
        <GhostButton onClick={() => onNavigate("journal")}>
          <NotebookPen size={14} className="inline mr-1.5 -mt-0.5" />
          Reading journal
        </GhostButton>
        <GhostButton onClick={() => onNavigate("stats")}>
          <BarChart3 size={14} className="inline mr-1.5 -mt-0.5" />
          Reading statistics
        </GhostButton>
      </div>

      {/* Continue reading */}
      <section>
        <BooksSectionHeader eyebrow="Pick up where you left off" title="Continue Reading" />
        {continueReading.length === 0 ? (
          <BookSurface className="mt-3 p-6">
            <BooksEmptyState
              icon={Clock}
              title="Nothing in progress yet"
              subtitle="Import a PDF or start a book from Want to Read, and it'll show up here."
            />
          </BookSurface>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mt-3">
            {continueReading.map((book) => (
              <ContinueReadingCard key={book.id} book={book} onOpen={() => onOpenBook(book.id)} />
            ))}
          </div>
        )}
      </section>

      {/* Shelves */}
      <section>
        <BooksSectionHeader
          eyebrow="Organized your way"
          title="Your Bookshelves"
          action={<GhostButton onClick={() => onNavigate("library")}>View all</GhostButton>}
        />
        <div className="flex flex-wrap gap-3 mt-3">
          {shelvesSummary(books, shelves).map((s) => (
            <BookSurface key={s.id} interactive className="px-4 py-3 flex items-center gap-3" onClick={() => onNavigate("library")}>
              <div
                className="w-9 h-9 rounded-full flex items-center justify-center"
                style={{ background: "var(--felix-surface-alt)", color: "var(--felix-accent)" }}
              >
                <BookOpen size={15} />
              </div>
              <div>
                <div className="text-sm font-medium" style={{ color: "var(--felix-text-primary)" }}>
                  {s.label}
                </div>
                <div className="text-xs" style={{ color: "var(--felix-text-muted)" }}>
                  {s.count} book{s.count === 1 ? "" : "s"}
                </div>
              </div>
            </BookSurface>
          ))}
        </div>
      </section>

      {/* Featured: recently added + favourites */}
      <section>
        <BooksSectionHeader eyebrow="Fresh on the shelf" title="Recently Added" />
        {recentlyAdded.length === 0 ? (
          <BookSurface className="mt-3 p-6">
            <BooksEmptyState title="Your library is empty" subtitle="Import a PDF or add a book from Discover to get started." />
          </BookSurface>
        ) : (
          <div className="books-grid mt-3">
            {recentlyAdded.map((b) => (
              <BookTile key={b.id} book={b} onOpen={() => onShowDetail(b.id)} />
            ))}
          </div>
        )}
      </section>

      {favourites.length > 0 && (
        <section>
          <BooksSectionHeader eyebrow="Close to your heart" title="Favourites" />
          <div className="books-grid mt-3">
            {favourites.map((b) => (
              <BookTile key={b.id} book={b} onOpen={() => onShowDetail(b.id)} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function shelvesSummary(books: BookRecord[], shelves: { id: string; name: string; bookCount: number }[]) {
  const builtIns = [
    { id: "all", label: "All Books", count: books.length },
    { id: "want_to_read", label: STATUS_LABELS.want_to_read, count: books.filter((b) => b.status === "want_to_read").length },
    { id: "reading", label: STATUS_LABELS.reading, count: books.filter((b) => b.status === "reading").length },
    { id: "completed", label: STATUS_LABELS.completed, count: books.filter((b) => b.status === "completed").length },
  ];
  const custom = shelves.filter((s) => s.id !== "favourites").map((s) => ({ id: s.id, label: s.name, count: s.bookCount }));
  return [...builtIns, ...custom];
}

function ContinueReadingCard({ book, onOpen }: { book: BookRecord; onOpen: () => void }) {
  const pct = book.progress?.percentComplete ?? 0;
  return (
    <BookSurface interactive className="p-3 flex gap-3" onClick={onOpen}>
      <BookCover book={book} size="sm" />
      <div className="flex-1 min-w-0 flex flex-col justify-between">
        <div>
          <div className="text-sm font-medium truncate" style={{ color: "var(--felix-text-primary)" }}>
            {book.title}
          </div>
          {book.author && (
            <div className="text-xs truncate" style={{ color: "var(--felix-text-muted)" }}>
              {book.author}
            </div>
          )}
        </div>
        <div>
          <ReadingProgressBar percent={pct} />
          <div className="text-[0.65rem] mt-1" style={{ color: "var(--felix-text-muted)" }}>
            {Math.round(pct)}% · page {book.progress?.currentPage ?? 0}
            {book.progress?.totalPages ? ` of ${book.progress.totalPages}` : ""}
          </div>
        </div>
      </div>
    </BookSurface>
  );
}

function BookTile({ book, onOpen }: { book: BookRecord; onOpen: () => void }) {
  return (
    <button className="flex flex-col gap-2 text-left group" onClick={onOpen}>
      <div className="book-surface-interactive rounded-md">
        <BookCover book={book} />
      </div>
      <div>
        <div className="text-xs font-medium leading-tight line-clamp-2" style={{ color: "var(--felix-text-primary)" }}>
          {book.title}
        </div>
        {book.author && (
          <div className="text-[0.68rem] mt-0.5 truncate" style={{ color: "var(--felix-text-muted)" }}>
            {book.author}
          </div>
        )}
      </div>
    </button>
  );
}
