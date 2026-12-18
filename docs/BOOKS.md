# BOOKS — Phase 5

BOOKS is FELIX's personal digital library: a real in-app PDF reader with
genuine text-layer search and highlighting, PDF import with duplicate
detection, a legitimate-metadata-only book discovery flow for Want to
Read, reading sessions and honest statistics, gentle (never
guilt-inducing) reading goals, and a reading journal — all wired into
FELIX's existing dock, widget, theme and FELIX-AI tool-calling systems.

See `docs/BOOKS_ARCHITECTURE.md` for the technical shape of the module
and `docs/BOOKS_TESTING.md` for how it was verified. See
`docs/DATABASE.md`'s `0006_books.sql` section for the full schema. This
document covers the feature set, the product decisions, and their
honesty constraints.

## Where it lives

```
src/modules/books/
  shared/ui.tsx            BookSurface, BookCover, BookChip,
                            ReadingProgressBar, ProgressRing,
                            BooksSectionHeader, BooksEmptyState,
                            PrimaryButton, GhostButton, Modal,
                            FieldLabel, TextInput, TextArea, Select —
                            every BOOKS screen is built from these,
                            layered on the shared --felix-* tokens.
  BooksModule.tsx           Section router + sidebar nav.
  BookDetailModal.tsx       Book detail overlay: cover, status, rating,
                            progress, actions, journal entries for the
                            book.
  reader/
    PdfReader.tsx           The integrated pdf.js reader screen.
    textHighlight.ts        Real text-layer search + highlight logic
                            (see "Honest text highlighting" below).
  sections/
    HomeSection.tsx         Continue Reading, bookshelves, featured,
                             quick actions — all derived from real data.
    LibrarySection.tsx      Grid/list views, shelves, import, search.
    DiscoverSection.tsx     Want-to-Read + legitimate metadata search.
    JournalSection.tsx      Reflections, quotes, reviews per book.
    GoalsSection.tsx        Annual/monthly/daily reading goals.
    StatisticsSection.tsx   Honest reading statistics.

src/services/books.ts       Typed invoke() wrappers for every BOOKS
                             Tauri command.
src/stores/booksStore.ts    One zustand store for all BOOKS state, with
                             optimistic local updates on every mutation.

src-tauri/src/commands/books.rs   All BOOKS Tauri commands: library
                                   CRUD, PDF import + metadata
                                   extraction (lopdf), shelves,
                                   discovery proxying, reading sessions,
                                   goals, journal, statistics.
```

## PDF import and duplicate detection

Import reads the file's bytes, hashes them (SHA-256), and extracts
metadata via `lopdf`'s Info dictionary (title/author) with the file name
as a graceful fallback when a PDF carries no metadata. The hash is
checked against every already-imported book before the file is copied
into the app's data directory (`books/<uuid>.pdf`) — importing the same
file twice surfaces "Already in your library" instead of creating a
duplicate entry.

**Want-to-Read vs. owned is never conflated.** A book added from Discover
metadata search has no `file` column set and is explicitly a want-to-read
entry; only an imported PDF (or a file attached later from a book's
detail page) marks a book as something the user actually owns and can
read. The UI reflects this distinction everywhere: a book without a file
opens its detail page on click, never the reader, and the Discover
section's copy says plainly that FELIX "never offers or links to
downloadable copies — only legitimate catalog information."

## Honest text highlighting

The reader uses pdf.js's real `TextLayer` rendering, not a visual-only
selection overlay. Selecting text produces a genuine floating
highlight-color toolbar; choosing a color wraps the selected text-layer
range in a real `<mark>` and records it (page number, color, excerpt) in
the book's "Highlights & notes" sidebar. In-document search
(`textHighlight.ts`) walks the same text layer across every page and
returns real per-page snippets and jump-to-match navigation — it does
not fabricate results.

This depends on the PDF actually carrying an extractable text layer.
Some PDFs (scanned-image pages, some DRM'd or flattened exports) have no
such layer, or a line of its own: pdf.js's own extraction returns no text
items. **FELIX detects this explicitly** rather than silently failing: if
a page's text layer is empty, the reader shows an honest limitation
banner ("This page doesn't have selectable text — highlighting and
search aren't available for it") instead of pretending highlighting
works or returning empty search results with no explanation.

## Discover: legitimate metadata only

Discover searches the Google Books API for title/author/ISBN metadata to
let the user add a book to Want to Read with a correct cover, author, and
page count. It does not scrape or link to unauthorized PDF sources, does
not offer downloads of copyrighted text, and never redistributes book
content — only publicly published catalog metadata (the same kind any
bookstore or library catalog shows).

Google Books' public API is rate-limited; under sustained testing it can
return HTTP 429. FELIX treats this as an expected, recoverable condition:
the section shows "Book discovery is unavailable right now" rather than
a raw error, and the rest of BOOKS (import, reading, journal, goals,
stats) works fully offline and is unaffected.

## Reading goals: gentle, never guilt-inducing

Goals (annual/monthly/daily; books/pages/minutes) are opt-in and framed
as a personal target, not a scoreboard — see the section's own copy:
"Set a gentle target for yourself — FELIX tracks your progress and
cheers you on, never guilt-trips you for a quiet week." There is no
streak-shaming, no red "you're behind" messaging, and no notification
that nags about an unmet goal.

Progress is only ever shown for what the stats layer can actually
compute today (annual books-goal progress, derived from completed-book
dates). A monthly/daily or pages/minutes goal — which would need
finer-grained session tracking than the current build stores — is shown
honestly as "Progress for this goal isn't tracked yet in this build —
coming soon" rather than a fabricated percentage.

## Honest statistics

`StatisticsSection` states up front: "Everything here comes from your
own library and reading sessions — nothing is estimated or invented."
Every number — books completed, pages read, time reading, current
streak, books-per-month, favourite genres, frequent authors — is a direct
aggregation over real rows in `reading_sessions`, `books`, and
`reading_goals`. A metric with no underlying data (no genre tagged on any
book, no reading sessions logged yet) renders its own honest empty state
rather than a zero dressed up as a real measurement.

## Known limitations (current build)

- No cover-image extraction from the PDF itself yet — covers are a
  generated placeholder (title/author on a tinted panel) unless metadata
  search supplied a real cover URL.
- Goal progress is only tracked for the annual books metric; other
  period/metric combinations show the "not tracked yet" state described
  above rather than a number.
- Verified on Linux only in this build — see `docs/BOOKS_TESTING.md` for
  exactly what that means and what remains unverified on Windows.
