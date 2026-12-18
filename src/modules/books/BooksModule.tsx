import { useEffect, useState } from "react";
import {
  Library,
  Home as HomeIcon,
  Compass,
  NotebookPen,
  BarChart3,
  Target,
} from "lucide-react";
import { useBooksStore } from "@/stores/booksStore";
import type { BookRecord } from "@/services/books";
import { HomeSection } from "./sections/HomeSection";
import { LibrarySection } from "./sections/LibrarySection";
import { DiscoverySection } from "./sections/DiscoverySection";
import { JournalSection } from "./sections/JournalSection";
import { StatsSection } from "./sections/StatsSection";
import { GoalsSection } from "./sections/GoalsSection";
import { BookDetailModal } from "./BookDetailModal";
import { PdfReader } from "./reader/PdfReader";
import "./books.css";

export type BooksSectionId = "home" | "library" | "discovery" | "journal" | "stats" | "goals";

const NAV: { id: BooksSectionId; label: string; icon: React.ElementType }[] = [
  { id: "home", label: "Home", icon: HomeIcon },
  { id: "library", label: "Library", icon: Library },
  { id: "discovery", label: "Discover", icon: Compass },
  { id: "journal", label: "Journal", icon: NotebookPen },
  { id: "goals", label: "Goals", icon: Target },
  { id: "stats", label: "Statistics", icon: BarChart3 },
];

export function BooksModule() {
  const hydrate = useBooksStore((s) => s.hydrate);
  const loaded = useBooksStore((s) => s.loaded);
  const allBooks = useBooksStore((s) => s.books);

  const [section, setSection] = useState<BooksSectionId>("home");
  const [detailBookId, setDetailBookId] = useState<string | null>(null);
  const [readingBookId, setReadingBookId] = useState<string | null>(null);

  useEffect(() => {
    if (!loaded) void hydrate();
  }, [loaded, hydrate]);

  const readingBook: BookRecord | undefined = allBooks.find((b) => b.id === readingBookId);
  const detailBook: BookRecord | undefined = allBooks.find((b) => b.id === detailBookId);

  const openBook = (id: string) => {
    const book = allBooks.find((b) => b.id === id);
    if (book?.file) setReadingBookId(id);
    else setDetailBookId(id);
  };

  if (readingBook) {
    return <PdfReader book={readingBook} onClose={() => setReadingBookId(null)} />;
  }

  const sectionProps = {
    onOpenBook: openBook,
    onShowDetail: (id: string) => setDetailBookId(id),
    onNavigate: setSection,
  };

  return (
    <div className="books-root h-full flex relative overflow-hidden">
      <aside
        className="w-[192px] flex-shrink-0 flex flex-col gap-1 p-3 overflow-y-auto books-scroll"
        style={{ background: "var(--felix-surface)", borderRight: "1px solid var(--felix-border)" }}
      >
        <div className="px-2 pt-2 pb-4">
          <div className="felix-heading text-base">Books</div>
          <div className="text-[0.65rem] mt-0.5" style={{ color: "var(--felix-text-muted)" }}>
            Your little library
          </div>
        </div>
        {NAV.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setSection(id)}
            className={`books-nav-item ${section === id ? "active" : ""}`}
          >
            <Icon size={16} />
            <span className="flex-1 text-left">{label}</span>
          </button>
        ))}
      </aside>

      <main className="flex-1 min-w-0 overflow-y-auto books-scroll">
        <div key={section} className="books-fade-up p-7 min-h-full">
          {section === "home" && <HomeSection {...sectionProps} />}
          {section === "library" && <LibrarySection {...sectionProps} />}
          {section === "discovery" && <DiscoverySection {...sectionProps} />}
          {section === "journal" && <JournalSection {...sectionProps} />}
          {section === "goals" && <GoalsSection />}
          {section === "stats" && <StatsSection />}
        </div>
      </main>

      {detailBook && (
        <BookDetailModal
          book={detailBook}
          onClose={() => setDetailBookId(null)}
          onRead={() => {
            setDetailBookId(null);
            setReadingBookId(detailBook.id);
          }}
        />
      )}
    </div>
  );
}
