# FELIX — Development Status

Read this file at the start of any new development session before
continuing. Last updated: Phase 3 (FELIX AI — the intelligence engine)
completion.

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

## Exact next steps

1. **You**: follow `docs/WINDOWS_BUILD.md` to run `npm install` + `npm run
   tauri:dev` on your HP Victus laptop, and walk the verification
   checklist there (transparency, tray, autostart, drag feel, the Phase 2
   context menu/widget gallery, and Phase 3's FELIX AI).
2. **You**: add a real OpenAI or Anthropic API key in Settings → FELIX AI
   → Provider and confirm a real round trip — streaming tokens, a tool
   call actually running, and (once a conversation passes 30 messages)
   the summary firing. None of this could be observed from the cloud
   container this phase was built in (see `docs/FELIX_AI.md`).
3. Build the remaining Phase 2 surfaces that were scoped out that round:
   Quick Settings panel, Notification Center, Theme Preview screen,
   Desktop Customization Center.
4. Begin Phase 5 (Planner + reminders + native notifications) against
   the `tasks`/`calendar_events`/`reminders`/`habits` tables already
   created in `0002_future_modules.sql` — note `create_task`/`list_tasks`
   (Phase 3's AI tools) already read/write the same `tasks` table, so
   Phase 5's own Planner UI and FELIX AI will share data naturally.
5. Commission/produce the real Felix character sheet (front, side,
   expressions, poses, seasonal outfits) from the reference photos, and
   wire it into `src/companion/animations.ts` + a new
   `CompanionArt.tsx` replacing the placeholder renderer. Phase 3 added
   AI-driven companion reactions (talking/thinking/idle while FELIX AI
   streams a reply) on top of the existing animation framework, so this
   slots into the same system without further plumbing.
