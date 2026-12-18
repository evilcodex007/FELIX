import { useState } from "react";
import { Search, Plus, Check, AlertCircle } from "lucide-react";
import { useBooksStore } from "@/stores/booksStore";
import * as booksApi from "@/services/books";
import type { DiscoveryResult, BookRecord } from "@/services/books";
import { BooksSectionHeader, BookSurface, BooksEmptyState, TextInput, PrimaryButton, STATUS_LABELS } from "../shared/ui";
import type { BooksSectionProps } from "../types";

export function DiscoverySection({ onShowDetail }: BooksSectionProps) {
  const books = useBooksStore((s) => s.books);
  const hydrate = useBooksStore((s) => s.hydrate);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<DiscoveryResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addedIds, setAddedIds] = useState<Set<string>>(new Set());

  const wantToRead = books.filter((b) => b.status === "want_to_read");

  async function runSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const found = await booksApi.searchBookMetadata(query.trim());
      setResults(found);
      if (found.length === 0) setError("No results found for that search.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Book discovery is unavailable right now.");
      setResults([]);
    } finally {
      setLoading(false);
    }
  }

  async function addToWantToRead(result: DiscoveryResult) {
    await booksApi.addDiscoveredBook(result);
    setAddedIds((prev) => new Set(prev).add(result.externalId));
    await hydrate();
  }

  return (
    <div className="flex flex-col gap-8 max-w-5xl">
      <BooksSectionHeader
        eyebrow="Find your next read"
        title="Discover Books"
        subtitle="Search public book metadata to add a title to Want to Read. FELIX never offers or links to downloadable copies — only legitimate catalog information. You can import the actual file later from your own PDF."
      />

      <form onSubmit={runSearch} className="flex gap-2 max-w-lg">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "var(--felix-text-muted)" }} />
          <TextInput
            placeholder="Search by title, author, or ISBN…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-8"
          />
        </div>
        <PrimaryButton type="submit" disabled={loading || !query.trim()}>
          {loading ? "Searching…" : "Search"}
        </PrimaryButton>
      </form>

      {error && (
        <BookSurface className="p-4 flex items-center gap-2 text-sm" style={{ color: "var(--felix-text-secondary)" }}>
          <AlertCircle size={15} style={{ color: "var(--felix-accent)" }} />
          {error}
          <span className="opacity-70">— you can still add books manually from the Library.</span>
        </BookSurface>
      )}

      {results.length > 0 && (
        <section>
          <h3 className="felix-heading text-sm mb-3">Search results</h3>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {results.map((r) => (
              <BookSurface key={r.externalId} className="p-3 flex gap-3">
                <div className="w-14 flex-shrink-0 rounded overflow-hidden" style={{ aspectRatio: "2/3", background: "var(--felix-surface-alt)" }}>
                  {r.coverUrl && <img src={r.coverUrl} alt={r.title} className="w-full h-full object-cover" />}
                </div>
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="text-sm font-medium line-clamp-2" style={{ color: "var(--felix-text-primary)" }}>
                      {r.title}
                    </div>
                    {r.author && (
                      <div className="text-xs mt-0.5 truncate" style={{ color: "var(--felix-text-muted)" }}>
                        {r.author}
                      </div>
                    )}
                    {r.publicationYear && (
                      <div className="text-[0.68rem] mt-0.5" style={{ color: "var(--felix-text-muted)" }}>
                        {r.publicationYear}
                        {r.pageCount ? ` · ${r.pageCount}p` : ""}
                      </div>
                    )}
                  </div>
                  <button
                    className="text-xs font-medium flex items-center gap-1 mt-2"
                    style={{ color: addedIds.has(r.externalId) ? "var(--felix-success)" : "var(--felix-accent)" }}
                    onClick={() => addToWantToRead(r)}
                    disabled={addedIds.has(r.externalId)}
                  >
                    {addedIds.has(r.externalId) ? (
                      <>
                        <Check size={12} /> Added to Want to Read
                      </>
                    ) : (
                      <>
                        <Plus size={12} /> Add to Want to Read
                      </>
                    )}
                  </button>
                </div>
              </BookSurface>
            ))}
          </div>
        </section>
      )}

      <section>
        <BooksSectionHeader eyebrow={`${wantToRead.length} book${wantToRead.length === 1 ? "" : "s"}`} title="Want to Read" />
        {wantToRead.length === 0 ? (
          <BookSurface className="mt-3 p-6">
            <BooksEmptyState title="No books waiting yet" subtitle="Search above, or add a book manually from the Library." />
          </BookSurface>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-3">
            {wantToRead.map((b) => (
              <WantToReadCard key={b.id} book={b} onOpen={() => onShowDetail(b.id)} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function WantToReadCard({ book, onOpen }: { book: BookRecord; onOpen: () => void }) {
  return (
    <BookSurface interactive className="p-3" onClick={onOpen}>
      <div className="text-sm font-medium line-clamp-2" style={{ color: "var(--felix-text-primary)" }}>
        {book.title}
      </div>
      {book.author && (
        <div className="text-xs mt-0.5 truncate" style={{ color: "var(--felix-text-muted)" }}>
          {book.author}
        </div>
      )}
      <div className="text-[0.65rem] mt-2 uppercase tracking-wide" style={{ color: "var(--felix-accent)" }}>
        {STATUS_LABELS[book.status]}
        {!book.file && " · metadata only"}
      </div>
    </BookSurface>
  );
}
