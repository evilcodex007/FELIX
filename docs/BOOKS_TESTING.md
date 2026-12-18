# BOOKS — Testing

## What was actually verified, and how

All verification in this phase was done by running the real compiled
Tauri app — not just unit tests — under a headless X server (Xvfb) on
Linux, driving it with `xdotool`, and inspecting real screenshots
(`import -window root`) of the running application. Where this document
says a feature "works," it means: the real app was launched, the feature
was exercised with real input, and a screenshot or a direct SQLite query
against the live app database confirmed the result — not that the code
merely compiles or that a unit test passes in isolation.

### Automated checks

- `npx tsc -b` — clean, no type errors.
- `npx vitest run` — 24 tests passing across 4 files (store logic,
  `textHighlight.ts` search/highlight behavior, and shared helpers).
- `cargo test` (in `src-tauri/`) — 35 tests passing, including BOOKS-
  specific coverage: `extract_pdf_meta_handles_a_nonexistent_file_gracefully`
  and five streak-calculation tests
  (`streak_counts_consecutive_days_ending_today`, `..._ending_yesterday`,
  `..._is_zero_if_the_most_recent_day_is_older_than_yesterday`,
  `..._is_zero_with_no_reading_days`, `..._stops_at_the_first_gap`).
- `cargo build --features custom-protocol` — clean (3 pre-existing dead-
  code warnings unrelated to BOOKS).

### Manual, screenshot-verified walkthroughs

Using a generated 12-page test PDF ("The Midnight Garden" by "Elena
Marchetti", built with `reportlab`, including real repeated selectable
body text) imported through the actual native GTK file-picker dialog:

- **Home**: real stats line, Continue Reading card, bookshelves —
  confirmed populated from the real imported book, no fabricated data.
- **Library**: grid and list views, filters, search, "Import PDF" via
  the native dialog, duplicate-import detection.
- **PDF reader**: page navigation, zoom percentage, "Fit width" mode,
  theme toggle, fullscreen control. Real text selection produced a real
  floating highlight-color toolbar; applying a highlight wrapped the
  selected text in a genuine `<mark>` and listed it correctly (with page
  number) in the "Highlights & notes" sidebar. In-document search
  returned real per-page snippets across all 12 pages.
- **Discover**: search form; a live run against the real Google Books API
  returned an HTTP 429 (confirmed via a direct `curl` test against
  `https://www.googleapis.com/books/v1/volumes` from this environment,
  which is reachable — the 429 is a genuine rate limit, not a network
  policy block), and the section correctly rendered its honest "Book
  discovery is unavailable right now" fallback rather than an error page
  or a silent empty state.
- **Journal**: new-entry modal (book select, type, optional page/title,
  content); saving a real entry persisted it, confirmed directly against
  the live `reading_notes` SQLite table and reflected immediately in the
  journal list.
- **Goals**: "Set a goal" modal (period/metric/target); saving a goal
  persisted it to `reading_goals` (confirmed via direct SQLite query) and
  immediately rendered its progress ring and honest "0 of N so far" copy.
- **Statistics**: real zeroed/empty states for a fresh library, each
  reading "no completed books yet" / "add a genre to see this" etc.
  rather than a fabricated number.
- **Book Detail modal**: cover, title/author, status chips, progress bar,
  Continue Reading / Mark Completed / favourite / edit actions, all
  reflecting the real book record.

### A test-harness pitfall worth recording (not an app bug)

Early in this pass, saving a new journal entry and a new reading goal
both appeared to silently fail — the modal closed but no row appeared in
SQLite. After adding temporary debug instrumentation and tracing every
layer (React state, the zustand store, the Tauri command, the raw SQL),
the root cause turned out to be **in the test harness, not the app**:

1. The app's window runs at a fixed screen offset (`60,50` in this
   Xvfb setup). A screenshot taken with `import -window root` captures
   the *entire* virtual screen, so a pixel position read off a screenshot
   must have that offset subtracted before it is a valid
   `xdotool ... --window <id>` coordinate. Reusing a screenshot pixel
   position directly caused clicks to land up to ~50–60px away from the
   intended control — sometimes on nothing, sometimes on a different
   control entirely (one misfire opened the app launcher instead of
   saving a journal entry).
2. Separately, a combined `xdotool mousemove ... click 1` sometimes
   failed to deliver a real click to WebKitGTK in this headless,
   window-manager-less environment, even at the correct coordinate.
   Splitting it into `mousemove`, a short sleep, then explicit
   `mousedown` / `mouseup` resolved this reliably.

Once both were corrected, every save (journal entry, reading goal)
worked immediately and persisted correctly on the first real attempt.
**No application code was at fault** — `save_book_journal_entry` and
`save_reading_goal` were correct from the start, as their passing Rust
unit coverage and direct-SQL verification both confirmed throughout the
investigation. This is recorded here so a future testing session in this
same environment doesn't re-diagnose the same false alarm.

### A real defect found and fixed in this pass

`ListRow` in `LibrarySection.tsx` wrapped `BookCover` (`size="sm"`, which
sets its own inline `width: 72`) in an additional `<div style={{ width:
40 }}>`, producing a conflicting width that let the cover's box-shadow
visually overlap the first couple of characters of the title/author text
in list view. Fixed by removing the redundant wrapper so `BookCover` lays
out directly in the row's flex gap. Verified fixed by screenshot after
rebuilding (see "Build pipeline" below).

A second, smaller issue: a book with an attached file always opened
straight into the reader on click, and the only route to its detail
modal was a double-click — which could never actually fire, because the
single click's `onClick` already navigates to the reader before a second
click can be interpreted as a double-click. Fixed by adding an explicit
"book details" (ⓘ) affordance to both the grid tile and list row, so the
detail modal (ratings, Mark Completed, favourite, per-book journal
entries) is reachable for every book, not only ones without a file.

### Known, disclosed gap: Windows

This phase was built, run, and screenshot-verified on Linux only, in
this cloud container. **No Windows build or runtime verification was
performed for BOOKS in this phase.** `docs/WINDOWS_BUILD.md` from Phase 1
documents the general Windows build/packaging steps that still apply;
nothing BOOKS-specific (the native file-picker dialog's `Ctrl+L`
path-entry flow used here is a GTK-specific interaction and has not been
checked against the Windows file picker) has been verified on Windows.
This is stated plainly rather than implied otherwise, per this project's
standing honesty requirement around platform verification.

## Build pipeline note (important for any future visual check)

`cargo build` (even with `--features custom-protocol`) embeds the
frontend (`frontendDist = "../dist"`) into the compiled Rust binary *at
Rust compile time*. Running `npx vite build` alone does **not** update
what an already-running, already-compiled binary serves. Any visual or
behavioral frontend change requires, in order:

1. `npx vite build` (from the repo root)
2. `cargo build --features custom-protocol` (from `src-tauri/`)
3. Kill the previously running `felix` process and relaunch the freshly
   built binary

before a new screenshot reflects the change. Several apparent "fix had no
effect" false alarms during this phase traced back to skipping step 2.
