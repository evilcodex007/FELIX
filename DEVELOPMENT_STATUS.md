# FELIX — Development Status

Read this file at the start of any new development session before
continuing. Last updated: Phase 5 (BOOKS — the personal digital library
ecosystem), branch `phase-5-books`.

## Completed features (Phase 5 — BOOKS, branch `phase-5-books`)

A complete personal digital library: real PDF import (SHA-256 duplicate
detection, `lopdf` metadata extraction with graceful fallbacks) and an
in-app reader (pdf.js) with genuine text-layer search and highlighting —
an honest limitation banner, never a silent failure, when a PDF has no
extractable text layer. An honest want-to-read-vs-owned distinction
throughout (a book without a file opens its detail page, never the
reader). Legitimate metadata-only discovery via the Google Books API for
Want to Read — never pirated sources, scraping, or download links — with
a correctly-handled honest fallback when the public API rate-limits
(HTTP 429). Reading sessions, a streak calculation, and statistics that
render an honest empty state rather than a fabricated number when there
is no underlying data. Gentle, never guilt-inducing reading goals
(annual/monthly/daily; books/pages/minutes), with progress shown only
for what the stats layer can actually compute today. A reading journal
(reflections/quotes/reviews, tags, favourites). A Book Detail modal
reachable from both an explicit "book details" affordance and double-
click, not only the latter (see below — the double-click path alone was
unreachable for a book with a file, since the row's single-click always
navigates to the reader first). FELIX AI tool-calling extended with
library-scoped read/action tools, reusing Phase 3's existing backend-
mediated, permission-gated architecture unchanged. Desktop/dock/widget/
theme integration reuses Phase 2's existing systems unchanged. New
migration `0006_books.sql` extends the Phase-1 placeholder book tables
rather than creating parallel ones. See `docs/BOOKS.md`,
`docs/BOOKS_ARCHITECTURE.md`, and `docs/BOOKS_TESTING.md` for full detail.

Two real defects were found and fixed during interactive verification
(not just unit tests — see `docs/BOOKS_TESTING.md`): (1) the Library
list view's `ListRow` wrapped `BookCover` in a conflicting-width div,
letting the cover's box-shadow visually overlap the first couple of
characters of the title/author text; (2) a book with an attached file had
no reachable path to its own Book Detail modal, because the row's
`onClick` (which opens the reader) always fires before a second click can
register as the `onDoubleClick` the detail modal depended on — fixed by
adding an explicit ⓘ "book details" affordance to both the grid tile and
list row.

## Completed features (Phase 4b follow-up — visual quality audit, branch `phase-4b-visual-audit`)

A full visual re-inspection of the merged Phase 4b overhaul, requested
before Phase 5 starts. See `docs/VISUAL_AUDIT_PHASE4B.md` for the full
report. 8 real defects found and fixed: a clock-widget/launcher-button
overlap, illegible native `<select>` dropdowns (missing dark
`colorScheme`), a harsh flat selected-theme outline, generic/bare
placeholder-module screens, titlebar-less floating windows, a hardcoded
(non-themed) close-button hover color, flat/shadowless desktop widgets,
and a wrapping label in Wellness. Re-verified by restarting the app and
re-screenshotting the same views; `tsc -b`, `vite build`, `vitest run`,
`cargo check` all pass.

## Completed features (Phase 4b — visual overhaul, branch `phase-4b-visual-overhaul`)

A design-system and polish pass across the whole application, requested
before Phase 5 (Books) begins. No backend/Rust changes; no existing
functionality removed.

- [x] **Design tokens** (`src/index.css`): a real spacing/radius/shadow/
      motion scale (`--felix-space-*`, `--felix-radius-*`,
      `--felix-shadow-*`, `--felix-ease-*`) layered on top of the existing
      per-theme palette variables, plus shared primitives
      (`.felix-surface`, `.felix-empty-state`, `.felix-skeleton`,
      `.felix-card-hover`) so every module can reach for the same
      building blocks instead of ad hoc divs. Global
      `prefers-reduced-motion` support.
- [x] **Original Felix mascot, redesigned**: `CompanionPlaceholderArt.tsx`
      is a wholly original (non-celebrity) character — soft layered
      blonde hair, warm expressive eyes, freckles, an oversized hoodie and
      headphones — replacing the old flat chibi silhouette, with gradient
      shading and a dedicated per-pose arm/accessory system. Four new
      poses added (reading, studying, dancing, listening-music) alongside
      the existing ones. See `docs/MASCOT_PIPELINE.md`.
- [x] **Formal mascot asset pipeline**: `CompanionRenderer.tsx` is now the
      single seam between the companion's interaction system and its
      art — it reads `ANIMATION_CLIPS[state].asset` and renders either the
      placeholder (today) or a professionally illustrated sprite strip
      (once `asset` is set), with zero other code changes required.
- [x] **Three newly art-directed seasonal themes** — Halloween
      ("Midnight Manor": deep plum/midnight purple), Diwali ("Festival of
      Lights": warm gold/amber, diyas and fireworks) and Spring ("Blossom
      Morning": pastel blossoms/soft green) — each with a hand-drawn SVG
      wallpaper and a real ambient particle layer, joining Christmas and
      Minimal Dark as fully art-directed (5 of 9 themes now real; Rainy
      Days/Summer/Autumn/Winter remain honest placeholders).
  - [x] A shared `ParticleField` component generalizes the ambient-effect
        system (rain/fireflies/falling-leaves/petals) so new themes don't
        need bespoke effect components.
- [x] **Desktop shell polish**: dock depth/glow/entrance animation,
      launcher and context-menu shadows upgraded to the new tokens,
      widgets get a hover lift and pop-in entrance.
- [x] **FELIX AI chat polish**: gradient message bubbles with an avatar
      glyph, a real empty state for the conversation list, animated
      message entrance.
- [x] **LIFEOS shared UI kit polish** (`src/modules/lifeos/shared/ui.tsx`,
      `lifeos.css`): interactive card hover/lift, a glowing empty-state
      icon, upgraded button transitions — applied automatically across
      every LIFEOS section (Dashboard, Planner, Calendar, Tasks, Habits,
      Wellness, Study, Journal, Analytics) since they all share this kit.
- [x] Verified by running the actual Tauri app (Xvfb) and screenshotting
      the desktop, FELIX AI, Settings/theme gallery, and LIFEOS Dashboard,
      including live theme switching to Midnight Manor and Festival of
      Lights. `tsc -b`, `vite build`, `vitest run`, and `cargo check` all
      pass.
- [ ] Not done in this pass: a per-pixel-transparent companion window
      cannot be verified in this headless Linux/Xvfb container (no
      compositor) — same pre-existing limitation noted for Phase 1–4;
      needs a real Windows pass. Per-section LIFEOS visual rewrites beyond
      the shared kit, and art-directing the remaining four seasonal
      themes, were treated as optional given the shared-kit approach
      already reskins every section automatically.

## Completed features (Phase 1)

- [x] Tauri 2 + React 18 + TypeScript + Rust project scaffolded, matching
      the spec's modular `src/` structure (desktop/dock/windows/widgets/
      companion/themes/modules/services/stores/types).
- [x] Premium Christmas Wonderland theme: hand-drawn SVG wallpaper (night
      sky, moon, snow-dusted hills, pine trees, fairy lights), restrained
      CSS snowfall, burgundy/forest/gold palette applied consistently to
      dock, windows, and widgets via CSS custom properties.
- [x] Customizable wallpaper layer, swappable per theme.
- [x] Real floating-window manager (`react-rnd`-based): drag, resize,
      minimize, maximize/restore (remembers pre-maximize rect), focus/
      z-order, close — all persisted to SQLite and restored on restart.
- [x] Modular application launcher (Ctrl+Space or the grid button),
      reads the same app registry the dock does.
- [x] Transparent, frameless, always-on-top anime Felix companion window:
      - Genuinely separate Tauri/OS window (verified via `xwininfo`).
      - Dock-hover reaction: physically eases its window position toward
        a hovered dock icon, verified moving in a real (headless) run.
      - Idle behavior state machine (drowsy → asleep → wake), disableable.
      - Click-to-open interaction panel (Talk to Felix, Show today's
        tasks, etc.) that hands off to the main window via events.
      - Full 15-state animation framework (`animations.ts`) with clearly
        labeled placeholder art (no claim of final artwork).
      - Seasonal outfit hook (`christmas-sweater` today, data-driven).
  - **Not yet implemented**: swapping in real painted character art;
    per-pixel click-through for the transparent window's empty margins
    (documented limitation — see ARCHITECTURE.md).
- [x] SQLite database: bundled (no system dependency), migration runner,
      37+ tables across migrations (Phase 1's `settings`/`window_states`
      + every future module's forward-compatible schema). Verified: fresh
      init creates all tables; settings and window layout round-trip
      correctly through a real run.
- [x] Working theme-switching system: 9 themes registered (2 fully
      art-directed: Christmas, Minimal Dark; 7 honestly-labeled
      placeholders for Halloween/Diwali/Rainy Days/Spring/Summer/Autumn/
      Winter), instant global re-theme verified visually.
- [x] System tray (Tauri built-in `tray-icon`, no plugin): Show/Hide/Quit
      menu, left-click toggles main window, built and present in a real
      run (Linux D-Bus warnings in that environment are expected and
      Windows-irrelevant).
- [x] Windows startup architecture: `tauri-plugin-autostart` wired to a
      Settings toggle; `tauri-plugin-single-instance` prevents duplicate
      processes; `tauri-plugin-window-state` persists the main OS
      window's own geometry; close-to-tray behavior implemented in Rust.

## Completed features (Phase 2 — desktop refinement)

- [x] **Dock honors its own settings**: `Dock.tsx`/`DockIcon.tsx` now read
      `dockPosition` (bottom/left/right) and `dockSize` from the settings
      store and actually lay out and resize accordingly
      (`src/dock/dockLayout.ts`), with a new "Dock icon size" slider in
      Settings. Fixes the Phase 1 gap where these settings existed but
      the component was hardcoded to a bottom, fixed-size dock.
- [x] **Window position memory**: closing a window no longer deletes its
      SQLite row — it's marked `is_open = 0` instead (migration
      `0003_window_state_memory.sql`). Reopening that app restores its
      last rect (`get_closed_window_rects` Rust command +
      `lastRectByApp` map in `windowStore.ts`) instead of re-cascading a
      fresh position. All cascaded and remembered rects are clamped to
      the current viewport (`clampToScreen()`), so a window can't open
      off-screen.
- [x] **Companion visibility is a real OS-level toggle**: new
      `set_companion_visible`/`get_companion_visible` Tauri commands
      (`src-tauri/src/commands/companion.rs`) actually show/hide the
      `companion` webview window. The Settings "Show Felix on the
      desktop" toggle, and the new desktop context menu's "Hide/Show
      Felix" item, both call through to this — verified via `xwininfo`
      showing the window's map state flip between `IsViewable` and
      `IsUnMapped`.
- [x] **Desktop right-click context menu**
      (`src/desktop/DesktopContextMenu.tsx`): Change theme (submenu of
      all 9 themes, with a live indicator on the active one), Add widget
      (submenu of the widget gallery), Show/Hide Felix, Open launcher,
      Settings, Refresh desktop. Only fires on the bare desktop surface —
      every other surface (dock, floating windows, widgets, launcher) is
      marked `data-felix-surface` and excluded.
- [x] **Widget system is SQLite-backed with a small gallery**: the
      `widgets` table (already existed since Phase 1) is now actually
      used (`src-tauri/src/commands/widgets.rs`, `widgetStore.ts`).
      Three widget kinds ship (Clock, Date, a local/offline Daily Quote —
      deliberately not a "live" quote-of-the-day service, to avoid
      fabricating a network feature that doesn't exist), addable from the
      context menu's "Add widget" submenu, draggable, and removable via a
      hover "×" button. A one-time migration carries over a Phase-1 user's
      single localStorage-persisted Clock widget instead of losing it.
- [x] **Dock-hover per-app companion reactions**: hovering each dock icon
      now plays a different Felix animation state (`dockExpressions.ts`'s
      `DOCK_HOVER_EXPRESSION` map — e.g. Books → thinking, Music → happy,
      Planner → working, Stray Kids → celebrating) instead of one
      generic "hover-reaction" for every app.
- [x] **Application launcher: search + recent + categories**: a search
      box filters by app title/description; a "Recent" row (tracked in
      localStorage, separate from window-manager state) shows the last 5
      apps launched through the launcher; the remaining apps are grouped
      into "Available" / "Coming soon" instead of one flat grid.
- [x] Automated tests: 17 vitest tests (window store state machine
      including the new remember/clamp behavior, widget store CRUD, theme
      registry completeness), passing.
- [x] Full TypeScript build (`tsc -b`) with zero errors; full Rust build
      (`cargo check`/`cargo build`) with zero warnings.

## Completed features (Phase 3 — FELIX AI, the intelligence engine)

Full design and verification detail: `docs/FELIX_AI.md` and
`docs/PRIVACY_AND_SECURITY.md`. Summary:

- [x] **Backend-mediated cloud AI**, OpenAI-compatible and
      Anthropic-compatible providers, streaming via SSE, cancellation,
      typed errors (no fake/fabricated replies on failure — verified
      against a real, non-mocked network failure; see below).
- [x] **Secure credential storage**: OS keychain (`keyring` crate) with
      an AES-256-GCM encrypted-file fallback for environments with no
      keychain daemon (this container's situation). The API key never
      touches SQLite, the frontend, or a log.
- [x] **Conversations, personality (8-trait sliders + presets), and
      long-term memory** kept as genuinely separate concerns — memory
      retrieval is relevance-ranked (embeddings when available, keyword
      overlap otherwise) and sensitive memory categories require
      explicit user approval before being used.
- [x] **Desktop tool-calling** against a fixed 5-tool catalog
      (`open_app`, `change_theme`, `set_companion_visible`,
      `create_task`, `list_tasks`), gated by a per-tool enable switch and
      a per-call confirmation modal (on by default for anything with a
      side effect); FELIX never reports an action as succeeded before
      the real result comes back.
- [x] **AI Settings Center**: Provider / Personality / Memory / Tools /
      Voice / Privacy tabs added to the existing Settings window.
- [x] **FELIX AI chat UI** flipped from placeholder to available in the
      module registry: conversation list (new/pin/archive/delete),
      streaming message bubbles, Stop button, mic input and
      auto-speak-on-completion via the browser's built-in Web Speech
      API (feature-detected, no cloud STT/TTS integration this phase).
- [x] Automated tests: 22 new Rust tests (provider HTTP/SSE parsing and
      error-mapping against a mocked server, tool-schema invariants,
      personality prompt construction, memory-relevance scoring) — all
      passing, plus the existing 17 frontend tests still passing
      unchanged (zero regressions).
- [x] Full TypeScript build (`tsc --noEmit`, `vite build`) and full Rust
      build (`cargo check`) both clean.
- [x] **Two real bugs found and fixed during interactive verification**
      (not just unit tests): (1) a zustand selector returning a fresh
      `[]` literal every call, which caused an infinite re-render loop
      that crashed the whole app to a blank screen the instant FELIX AI
      was opened with no messages yet; (2) the "no provider configured"
      check only ran once per component mount, so adding/activating a
      provider while the FELIX AI window stayed open in the background
      left it stuck showing the old notice — fixed by moving that check
      into the shared `aiStore` and re-running it on every open and
      after every provider change in Settings.

## Completed features (Phase 4 — LIFEOS, the complete personal life management ecosystem)

Full design and verification detail: `docs/LIFEOS.md`,
`docs/CALENDAR_ARCHITECTURE.md`, `docs/REMINDER_ENGINE.md`, and
`docs/LIFEOS_TESTING.md`. Summary:

- [x] **One cohesive LIFEOS module, 11 sections**: Dashboard, Yearly
      Planner, Calendar, Tasks, Habits, Wellness, Skincare, Study
      Planner, Journal, Notifications, Analytics — one component with
      an internal section router and sidebar nav, not 11 separate dock
      apps, reusing the `planner`/`wellness` `AppId`s that already
      existed as Phase 1 placeholders.
- [x] **Full calendar system**: Month/Week/Day views, a real recurrence
      engine (`src-tauri/src/recurrence.rs`, 7 passing unit tests)
      supporting daily/weekly/monthly/yearly rules with correct
      month-end and leap-day clamping, occurrences expanded on-the-fly
      (never materialized, so duplicate recurring-event generation is
      structurally impossible rather than merely avoided).
- [x] **Advanced task management**: priority/category/subtasks/notes/
      recurrence, All/Today/Upcoming/Overdue/Completed/by-category/
      by-priority views, native HTML5 drag-and-drop manual reordering,
      bulk completion.
- [x] **Habit tracker that is encouraging, not guilt-inducing** (an
      explicit spec requirement, enforced in logic and copy, not just
      intent): true toggle logging, streaks that treat "not yet logged
      today" as neutral, muted (not alarm-red) unlogged-day styling, and
      frequency changes that never touch historical log rows.
- [x] **Water and exercise tracking** with fully user-configurable
      targets (never a universal medical number) and explicitly no
      calorie/health-metric display.
- [x] **Skincare routine manager** — separate morning/evening routines,
      custom steps, daily completion tracking, history.
- [x] **Study Planner with a real Pomodoro timer** — custom focus/break
      durations, pause/resume/reset, session history, verified actually
      counting down live in a real run.
- [x] **Restart-safe, duplicate-free reminder engine**
      (`src-tauri/src/reminder_scheduler.rs`): a background Rust loop
      (started once in `main.rs`'s `.setup()`, independent of any open
      window) polling every 30s, with a single `notification_history.
      dedupe_key UNIQUE` mechanism that is the entire basis for both
      "survives a restart" and "never duplicates" — see
      `docs/REMINDER_ENGINE.md` for exactly how. Quiet hours (with
      correct midnight-wraparound handling) are respected.
- [x] **8 new FELIX AI tools** (`create_event`, `get_today_schedule`,
      `get_week_summary`, `log_habit`, `log_water`, `log_exercise`,
      `complete_skincare_routine`, `create_reminder`) extending Phase
      3's fixed tool catalog and inheriting its confirmation/permission
      model unchanged — all database-backed, no fabricated data.
- [x] **8 new desktop widgets** (Today's Schedule, Task Progress, Habit
      Tracker, Water Tracker, Next Reminder, Study Timer, Monthly
      Calendar, Weekly Goals) extending Phase 2's widget system with
      zero changes to its rendering/gallery mechanism.
- [x] **Local-by-default Journal** — never sent to a cloud AI provider
      automatically; an explicit, off-by-default opt-in checkbox gates
      FELIX AI reading journal content at all.
- [x] **Analytics that never fabricates missing data** — an explicit
      empty state ("not enough data yet") rather than misleading
      all-zero charts when a range has no activity.
- [x] **Automated tests**: 7 new Rust recurrence tests + 1 widened
      existing AI-tools test (29 Rust tests total, 0 failures); 17
      existing frontend tests still passing unchanged (0 regressions).
      Full TypeScript build (`tsc --noEmit`, `vite build`) and full Rust
      build (`cargo check`) both clean.
- [x] **Two real bugs found and fixed during interactive verification**
      (not just unit tests — see `docs/LIFEOS_TESTING.md`): (1) the
      Calendar Day view replaced its entire hourly timeline with an
      empty-state card when a day had no events, even though that
      card's own text told the user to click an hour that no longer
      existed on screen; (2) native `<select>` elements across the app
      (not just LIFEOS) rendered as unstyled plain-white boxes under
      WebKitGTK regardless of their CSS background, because the shared
      `Select` primitive never set `appearance: none` — fixed project-
      wide in that one shared component.

## Verified how

See `docs/WINDOWS_BUILD.md`'s "What was already verified" section for the
exact commands run and what each screenshot/log proved, inside this
project's Linux cloud container (Tauri's Linux/WebKitGTK target, used as
a stand-in since this container cannot build or run Windows binaries).
Phase 2's new pieces (context menu, widget gallery, window-position
memory, companion show/hide) were each interactively exercised the same
way — synthetic `xdotool` clicks, `import` screenshots, and direct SQLite
reads of the on-disk `.db` file to confirm persistence — and are listed
there too. **The Windows-specific pieces are architected and
code-complete, but still need a pass on your actual HP Victus laptop.**

Phase 3's FELIX AI was verified the same interactive way, with one
important addition: a provider was configured through the real UI (label,
kind, model, a dummy key), activated, and a real message was sent —
confirming the full request pipeline actually fires and that a genuine
network failure (this container's proxy refuses `api.openai.com`, a real
non-mocked `HTTP 403`) is surfaced to the user as an honest error, not a
fabricated reply. See `docs/FELIX_AI.md`'s "What's actually verified"
section for the precise, specific list of what that is and is not — it
deliberately does not claim a live model response was ever seen, because
one wasn't (and couldn't be, from this container).

Phase 4's LIFEOS was verified the same interactive way — see
`docs/LIFEOS_TESTING.md` for the full list, including the real app
launched under Xvfb, all 11 sections screenshotted with real content, a
widget added to the desktop and interactively exercised (the Water
Tracker's "+250ml" button clicked, confirmed updating live through a
real SQLite round trip), and the two real bugs that pass found and
fixed (see above).

Phase 5's BOOKS was verified the same interactive way — see
`docs/BOOKS_TESTING.md` for the full list: a real 12-page test PDF
imported through the actual native GTK file dialog; the reader's
text-layer search and highlighting confirmed genuine (not just visually
present) by inspecting the resulting `<mark>` elements and the
Highlights & notes sidebar; a journal entry and a reading goal each
confirmed persisted with a direct SQLite query against the live
database; the Discover section's honest rate-limit fallback confirmed
against a real (not mocked) Google Books API 429; and the two real bugs
found and fixed (see above). **Verified on Linux only** — no Windows
build or runtime pass was performed for BOOKS this phase; see
`docs/BOOKS_TESTING.md`'s "Known, disclosed gap: Windows" section.

## Known limitations / honest gaps

- Companion art is a procedural placeholder (clearly watermarked), not
  the final painted character sheet.
- Companion window transparency could not be visually confirmed on Linux
  (no compositor in the headless test environment) — architecturally
  correct, needs a Windows-side look.
- No MSI/NSIS installer has actually been produced yet (requires building
  on Windows — see docs/WINDOWS_BUILD.md).
- The following items from the Phase 2 directive were **not** implemented
  this session, scoped out deliberately rather than attempted shallowly
  (see "Exact next steps" below): Quick Settings panel, Notification
  Center, a dedicated Theme Preview screen, a dedicated Desktop
  Customization Center app, a weather widget (would need a real weather
  API/key and an honest "not configured" placeholder until one is wired
  up — not fabricated), a reduced-motion/accessibility pass, and window
  snapping.
- **Phase 3**: no real model response has been observed from this
  container — the OpenAI/Anthropic APIs are outside its network
  allowlist, so only the failure path (not the success path) is verified
  end-to-end here. The OS-keychain path of credential storage also
  cannot be exercised here (no keychain daemon); the encrypted-file
  fallback it falls back to is tested and is what actually runs in this
  environment. Both need a pass with a real key on your Windows laptop —
  see `docs/FELIX_AI.md`'s "What's actually verified" section.
- Voice (Phase 3) uses the browser's built-in Web Speech API only — no
  cloud STT/TTS integration, by design (see `docs/FELIX_AI.md`).
- **Phase 4**: Windows' actual notification/background-execution
  behavior (toast appearance, Focus Assist, battery-saver throttling)
  cannot be exercised from this container — the reminder scheduler's
  dedupe/quiet-hours logic is verified structurally and by unit test,
  but a real OS toast has not been seen on screen. A reminder stored in
  a non-`'system'` IANA timezone displays correctly everywhere but is
  not fired at the correct wall-clock moment in its own zone by the
  scheduler — a deliberate, documented scope-cut (no `chrono-tz`
  dependency was added). See `docs/REMINDER_ENGINE.md` and
  `docs/CALENDAR_ARCHITECTURE.md` for exactly where these boundaries
  are and why. Both need a pass on your actual HP Victus laptop.
- **Phase 5**: no cover-image extraction from the PDF itself yet — covers
  are a generated placeholder (title/author on a tinted panel) unless
  metadata search supplied a real cover URL. Goal progress is only
  tracked for the annual books metric; other period/metric combinations
  show an honest "not tracked yet" state. Verified on Linux only — no
  Windows build/runtime pass for BOOKS; the native file-picker's `Ctrl+L`
  path-entry flow used here is GTK-specific and has not been checked
  against the Windows file picker. See `docs/BOOKS.md`'s "Known
  limitations" and `docs/BOOKS_TESTING.md`'s Windows section.
- `npm audit` is clean (0 vulnerabilities) as of this writing.

## Important architectural decisions

- **Settings as one JSON blob column**, not one SQLite column per field —
  matches the `AppSettings` TS/Rust struct exactly, trivial to extend
  without a migration for every new setting. Window layout and widgets,
  by contrast, use real columns since they're queried/filtered more
  meaningfully (e.g. `window_states.is_open`, `widgets.visible`).
- **Floating windows are a from-scratch react-rnd implementation**, not
  a third-party "web OS" window-manager library — keeps full control over
  persistence and theming, at the cost of writing drag/resize chrome
  ourselves (done, in `src/windows/FloatingWindow.tsx`).
- **Companion ↔ main window talk only through Tauri events**, never
  shared React/zustand state — this is a hard architectural boundary
  that must be preserved even as the companion gets smarter (e.g. Phase 7
  AI-driven companion reactions should still arrive as an event from the
  main window's AI service layer, not a new direct binding).
- **Theme application is DOM-custom-property-based**, not a React context
  re-render — chosen so that theme changes are instant and don't require
  every themed component to subscribe to a context; components read
  `var(--felix-*)` in inline styles.
- **Window/widget "soft delete" via a boolean column** (`is_open` /
  `visible`) rather than a hard `DELETE`, specifically so the last known
  rect survives a close and can seed the next open — a small, targeted
  schema change (`ALTER TABLE ... ADD COLUMN`) rather than a new table.
- **Phase-2 schema shipped in Phase 1** (`0002_future_modules.sql`) — a
  deliberate bet that it's cheaper to design the full data model once,
  now, than to retrofit it under five separate future features. If a
  table's shape turns out wrong once a feature actually uses it, an
  `ALTER TABLE` migration fixes it then — nothing here is a hard
  commitment, just a head start.
- **AI is backend-mediated, full stop** (Phase 3) — the frontend never
  calls a provider's HTTPS endpoint or holds an API key; every provider
  call goes through a Rust `ChatProvider` trait impl. This is the same
  "Rust owns the outside world" rule the rest of this file's decisions
  already follow for the filesystem and OS APIs, just extended to the
  one new thing that talks to the actual internet.
- **Memory is not conversation history** (Phase 3) — two separate tables,
  two separate retrieval paths, and sensitive memory categories require
  explicit approval before use. This was an explicit spec requirement,
  not an incidental design choice, and it's enforced in the data model
  (a `sensitive` column), not just in a comment somewhere.
- **A fixed tool catalog, never arbitrary execution** (Phase 3) — FELIX AI
  can only call five named, schema-defined tools, each independently
  enable/disable-able and confirmation-gated. There is no "run this code"
  or "execute this command" tool, and adding one would be a deliberate,
  separate decision, not a natural extension of this list.
- **Recurrence as a JSON rule on the owning row, not a separate rules
  table** (Phase 4) — a recurrence rule belongs to exactly one event
  (true 1:1), so a join-table would add nothing but overhead; same
  reasoning as the settings-blob decision above. See
  `docs/CALENDAR_ARCHITECTURE.md`.
- **Calendar times stored as naive local civil time + a timezone
  string, not UTC** (Phase 4) — "every day at 9am" means the wall-clock
  time doesn't move across a DST transition, which civil-time
  arithmetic gives for free and UTC storage would require detecting and
  compensating for. No `chrono-tz` dependency needed for the default
  (and overwhelmingly common) `timezone = 'system'` case. See
  `docs/CALENDAR_ARCHITECTURE.md` for the exact, honest boundary this
  creates for a genuinely non-system-timezone event.
- **One `notification_history.dedupe_key UNIQUE` column is the entire
  restart-safety and duplicate-prevention mechanism** (Phase 4) — rather
  than separate in-memory "have I shown this since I started" state, the
  OS notification only fires if the SQL insert that records it actually
  inserted a new row. This is what makes "restart-safe" and
  "duplicate-free" the same guarantee instead of two features to build
  and keep in sync. See `docs/REMINDER_ENGINE.md`.
- **A background Rust scheduler loop, not a frontend timer** (Phase 4) —
  `reminder_scheduler::spawn()` runs for the lifetime of the process,
  started once in `main.rs`'s `.setup()`, independent of any window
  being open. A `setTimeout` in a React component dies with that
  component; this is the one change that actually makes "reminders
  survive restarting FELIX" true rather than aspirational.
- **LIFEOS is one module with 11 sections, not 11 dock apps** (Phase 4) —
  the spec's brief frames LIFEOS as "your whole life, one place," and a
  single component with an internal section router matches that framing
  more honestly than 11 separate floating windows would.

## Exact next steps

1. **You**: follow `docs/WINDOWS_BUILD.md` to run `npm install` + `npm run
   tauri:dev` on your HP Victus laptop, and walk the verification
   checklist there (transparency, tray, autostart, drag feel, the Phase 2
   context menu/widget gallery, Phase 3's FELIX AI, and Phase 4's LIFEOS
   — in particular, a real reminder actually producing a Windows toast
   notification, surviving a restart without duplicating, and quiet
   hours being honored against your system clock).
2. **You**: add a real OpenAI or Anthropic API key in Settings → FELIX AI
   → Provider and confirm a real round trip — streaming tokens, a tool
   call actually running (including the 8 new LIFEOS tools), and (once a
   conversation passes 30 messages) the summary firing. None of this
   could be observed from the cloud container this phase was built in
   (see `docs/FELIX_AI.md`).
3. Build the remaining Phase 2 surfaces that were scoped out that round
   and not covered by this phase: Quick Settings panel, a dedicated
   Theme Preview screen, a dedicated Desktop Customization Center app.
   (Notification Center is now built — see Phase 4's "Completed
   features" above.)
4. Commission/produce the real Felix character sheet (front, side,
   expressions, poses, seasonal outfits) from the reference photos, and
   wire it into `src/companion/animations.ts` + a new
   `CompanionArt.tsx` replacing the placeholder renderer. Phase 3 added
   AI-driven companion reactions on top of the existing animation
   framework, and Phase 4 added task/habit/skincare-completion
   reactions the same way, so this slots into the same system without
   further plumbing.
5. Add `chrono-tz` and the frontend `Intl`-based re-projection needed to
   correctly display/fire a non-system-timezone calendar event or
   reminder at its own zone's wall-clock time — the one deliberate scope
   cut this phase made (see `docs/CALENDAR_ARCHITECTURE.md` and
   `docs/REMINDER_ENGINE.md`).
6. **You**: give BOOKS a pass on your actual Windows machine — in
   particular the native file-picker import flow (this phase's
   verification used a GTK-specific `Ctrl+L` path-entry interaction that
   has no equivalent to check against the real Windows file picker), and
   confirm a real Google Books API round trip from an unrestricted
   network (this phase only observed a genuine rate limit from this
   container, never a successful result).
7. Add real cover-image extraction from a PDF's embedded first page or
   thumbnail, so an imported book doesn't fall back to the generated
   title/author placeholder cover when Discover metadata didn't supply
   one.
8. Extend reading-goal progress tracking beyond the annual books metric
   (monthly/daily, pages/minutes) once finer-grained session aggregation
   is built — today those honestly show "not tracked yet" rather than a
   fabricated number (see `docs/BOOKS.md`).
9. Begin whichever later-phase module (Music, Stray Kids, Arcade, Study
   Studio, Creative Studio, Instruments) is next against the tables
   `0002_future_modules.sql` already created for it.
