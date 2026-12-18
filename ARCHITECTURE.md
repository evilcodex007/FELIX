# FELIX — Architecture

This document describes how the Phase 1 foundation (and Phase 2's desktop
refinement on top of it) is built, and the seams left for Books, Music,
Planner, FELIX AI, Stray Kids and the rest of the spec's modules to attach
to without rewriting anything here.

## Why Tauri 2

FELIX is a genuine native Windows desktop application, not a website:

- **Rust backend** (`src-tauri/`) owns the SQLite database, settings,
  window-layout persistence, the system tray, and Windows startup
  registration. The frontend never touches the filesystem or OS APIs
  directly — it only calls typed Tauri commands (`src/services/*.ts`).
- **Two independent OS windows**, not one window with an iframe:
  - `main` — the desktop shell (wallpaper, dock, floating windows, widgets).
  - `companion` — a transparent, frameless, always-on-top window that is
    the anime Felix mascot. It is a real separate webview process; it
    does not share React state with the main window. They communicate
    exclusively through Tauri's event system
    (`src/services/companionBridge.ts`), which is how this architecture
    stays correct even if a future version runs the companion in its own
    native overlay technology instead of a webview.
- Both windows are declared in `src-tauri/tauri.conf.json` and built from
  two Vite entry points (`index.html`, `companion.html`) — see
  `vite.config.ts`'s `rollupOptions.input`.

## Frontend layering

```
src/
  types/          Shared TS contracts (AppId, ManagedWindow, ThemeDefinition, ...)
  modules/        registry.ts (every app FELIX can launch) + one folder per module
  themes/         ThemeDefinition data + the CSS-custom-property engine
  stores/         zustand: windowStore, themeStore, settingsStore
  services/       db.ts (SQLite IPC), system.ts (tray/startup IPC), companionBridge.ts
  desktop/        Desktop.tsx, Wallpaper.tsx, AppLauncher.tsx,
                  DesktopContextMenu.tsx, ambient effects
  dock/           Dock.tsx, DockIcon.tsx (incl. dock-hover → companion
                  bridge), dockLayout.ts (position/size), dockExpressions.ts
                  (per-app hover reaction mapping)
  windows/        WindowManager.tsx, FloatingWindow.tsx (react-rnd based)
  widgets/        widgetStore.ts (SQLite-backed), widgetRegistry.ts, and
                  one component per widget kind (Clock, Date, Quote)
  companion/      The companion window's OWN React app — never imported by
                  the main window, and vice versa.
```

### Adding a new module (e.g. Books in Phase 6)

1. Flip `status: "placeholder"` → `"available"` in
   `src/modules/registry.ts` for that `AppId`.
2. Build `src/modules/books/BooksModule.tsx`.
3. Register it in `src/modules/ModuleContent.tsx`'s `MODULE_COMPONENTS` map.
4. If it needs its own tables, they likely already exist (see
   `src-tauri/migrations/0002_future_modules.sql`) — add a new numbered
   migration only for anything not already covered.
5. Add any new Tauri commands under `src-tauri/src/commands/<module>.rs`,
   register them in `main.rs`'s `invoke_handler!`, and add a thin wrapper
   in `src/services/`.

Nothing in the Dock, WindowManager, AppLauncher, or theme engine needs to
change — they all read from the registry and the window store.

## Window manager

`src/stores/windowStore.ts` is the single source of truth for every
floating window: position, size, z-order, minimized/maximized state. It:

- Opens one window per `AppId` (clicking an already-open app's dock icon
  focuses/restores it instead of duplicating it).
- Persists every meaningful change (drag stop, resize stop, minimize,
  maximize) to SQLite via `src/services/db.ts`, so layout survives a
  restart.
- Is rendered by `src/windows/WindowManager.tsx` → one `FloatingWindow`
  (built on `react-rnd`) per entry.
- **Remembers last position per app (Phase 2)**: closing a window calls
  `close_window_state`, which sets `window_states.is_open = 0` instead of
  deleting the row (migration `0003_window_state_memory.sql`). Reopening
  that `AppId` checks an in-memory `lastRectByApp` map (populated from
  `get_closed_window_rects` during hydrate) before falling back to a
  fresh cascaded position. `get_window_states` (used to restore the
  startup layout) only returns `is_open = 1` rows, so a closed app never
  reappears after a restart just because its row still exists.
- **Clamps to the viewport (Phase 2)**: both a freshly cascaded rect and
  a remembered one are passed through `clampToScreen()`, which shrinks
  anything wider/taller than the current window and keeps `x`/`y` within
  a 24px margin — a window can never open fully or partially off-screen.

## Theme engine

`src/themes/` defines a `ThemeDefinition` per theme id: palette, wallpaper,
dock/widget styling, ambient effect, and companion outfit. Switching a
theme calls `applyThemeToDocument()`, which writes every value to CSS
custom properties on `:root` (`--felix-*`). Every component reads colors
from those properties rather than Tailwind's static palette, so:

- A new theme is pure data — add a `ThemeDefinition` and register it in
  `src/themes/index.ts`. No component changes needed.
- Theme changes apply instantly across the whole desktop, with no React
  re-render cascade required for color changes.

Phase 1 ships two fully art-directed themes (Christmas Wonderland,
Minimal Dark) and seven functional placeholders for the themes scheduled
for later phases (Halloween, Diwali, Rainy Days, Spring, Summer, Autumn,
Winter) — see `src/themes/planned-themes.ts` for why and how they're
structured to make the real art direction a pure data change later.

## The Felix companion

See `src/companion/` and `src-tauri/src/main.rs`'s companion positioning
code. Key pieces:

- **Transparent, frameless, always-on-top window** — configured in
  `tauri.conf.json`, positioned at runtime (bottom-right of the monitor the
  main window opened on) since screen size isn't known at config time.
- **Dock-hover reaction** — `DockIcon.tsx` resolves the hovered icon's
  *screen* coordinates (combining the main window's outer position with
  the icon's `getBoundingClientRect()`) and emits a `felix://dock-hover`
  event. `CompanionApp.tsx` eases its real OS window position toward that
  point every animation frame (`requestAnimationFrame`, not CSS transition
  — because what's moving is the *window itself*, not a DOM element).
- **Animation framework** — `src/companion/animations.ts` defines all 15
  states from the spec (idle, blink, happy, excited, sleepy, sleeping,
  thinking, talking, surprised, waving, working, sad, celebrating,
  hover-reaction, walking) as data. `CompanionPlaceholderArt.tsx` is an
  explicitly labeled placeholder renderer — swapping in the real character
  sheet (once painted from the reference photos) means pointing
  `AnimationClip.asset` at real frames; nothing else changes.
- **Idle behavior** — `useIdleBehavior.ts` is a pure timeout-based state
  machine (drowsy after 90s, asleep after 4 min, wakes on any interaction),
  disableable via Settings.
- **Interaction panel** — `InteractionPanel.tsx` opens on click and emits
  `felix://open-app` / `felix://companion-action` events that the *main*
  window listens for, keeping all business logic (which app to open, what
  "ask for help" does) out of the companion process.
- **Per-app hover reactions (Phase 2)** — `dockExpressions.ts`'s
  `DOCK_HOVER_EXPRESSION` map assigns each `AppId` a specific
  `CompanionAnimationState` (Books → thinking, Music → happy, Planner →
  working, Stray Kids → celebrating, ...). `DockIcon.tsx` includes it in
  the `felix://dock-hover` event's `expression` field; `CompanionApp.tsx`
  plays that state instead of one generic "hover-reaction" for every app.
- **Real show/hide, not just CSS (Phase 2)** — `set_companion_visible` /
  `get_companion_visible` (`src-tauri/src/commands/companion.rs`) call
  `WebviewWindow::show()`/`hide()` on the actual `companion` OS window.
  Both the Settings "Show Felix on the desktop" toggle and the desktop
  context menu's "Hide/Show Felix" item go through these — verified with
  `xwininfo` showing the window's map state flip between `IsViewable` and
  `IsUnMapped`, not just an opacity change in the DOM.

### Known limitation of headless/Linux verification

Real pixel-level window transparency (the companion's background being
genuinely see-through to the desktop behind it) requires desktop
compositing. It renders correctly under Windows' DWM compositor. It does
**not** render correctly in a plain Xvfb X server with no window manager
(used for this project's Linux CI-style verification) — there the
companion window shows as an opaque black rectangle around the character.
This is a property of the headless test environment, not a bug in the
app; see `docs/WINDOWS_BUILD.md` for what to verify once this project is
built on the target Windows laptop.

## Dock customization (Phase 2)

`Dock.tsx` reads `dockPosition` (`"bottom" | "left" | "right"`) and
`dockSize` from `useSettingsStore` and passes both to every `DockIcon`.
`src/dock/dockLayout.ts` holds the pure layout-class helpers
(`dockContainerClass`, `dockInnerFlexClass`) so the orientation logic
isn't duplicated inside the component. `DockIcon.tsx` derives a
`vertical` boolean from `position` and changes its hover-lift direction,
tooltip side, and open-indicator-dot placement accordingly; icon size is
driven entirely by the `iconSize` prop rather than a hardcoded Tailwind
class. This replaces the Phase 1 gap where these settings existed in
`AppSettings` and the Settings UI but the component itself was hardcoded
to a bottom, fixed-size dock.

## Desktop context menu (Phase 2)

`src/desktop/DesktopContextMenu.tsx` listens for a native `contextmenu`
event at the window level and renders a custom menu, but only when the
event's target isn't inside an element marked `data-felix-surface` — that
attribute is applied to the dock, every floating window, the widget
layer, and the launcher overlay, so right-clicking any of those still
gets their own (current or future) handling instead of being shadowed by
the desktop menu. Actions: Change theme (submenu over `THEME_ORDER`, with
a live marker on the active theme), Add widget (submenu over the widget
gallery), Show/Hide Felix, Open launcher, Settings, Refresh desktop. It
talks only to existing stores (`themeStore`, `settingsStore`,
`windowStore`, `widgetStore`) — it owns no state of its own beyond the
menu's open/closed position and which submenu is open.

## Desktop widgets (Phase 2)

Phase 1 shipped one widget (Clock) with its position hardcoded to
`localStorage`. Phase 2 makes the `widgets` SQLite table (already defined
since Phase 1) the actual source of truth:

- `src-tauri/src/commands/widgets.rs` — `get_widgets` (only
  `visible = 1` rows), `save_widget` (upsert), `delete_widget`.
- `src/widgets/widgetStore.ts` — a zustand store mirroring the window
  store's shape (`hydrate`, `addWidget`, `updateRect`, `removeWidget`),
  persisting every change through `src/services/db.ts`.
- `src/widgets/widgetRegistry.ts` — one `WidgetDefinition` per
  `WidgetType` (component, title, icon, default size); adding a new
  widget kind means adding one entry here plus its component, the same
  pattern as `modules/registry.ts` for apps.
- `WidgetLayer.tsx` renders every hydrated widget inside a draggable
  `Rnd`, with a hover "×" button calling `removeWidget`. A one-time
  migration check carries over a Phase-1 user's single
  localStorage-persisted Clock widget into the new system instead of
  silently losing it on upgrade.
- Widgets are added from the desktop context menu's "Add widget"
  submenu, at the exact point the menu was opened.
- The Daily Quote widget is a small local, hand-picked list (picked
  deterministically by day-of-year), explicitly *not* fetched from any
  live service — consistent with this project's rule against fabricating
  "live" data (the same reasoning that kept a weather widget out of
  Phase 2 entirely: it would need a real API key and an honest
  "not configured" state until one exists).

## System tray & Windows startup

- `src-tauri/src/tray.rs` builds the tray icon + menu (Show/Hide/Quit)
  using Tauri's built-in `tray-icon` feature (no plugin needed).
- Closing the main window hides it to the tray instead of quitting, if
  `AppSettings.closeToTray` is true (default) — implemented via
  `on_window_event`'s `CloseRequested` handler in `main.rs`, backed by an
  in-memory `AtomicBool` in `AppState` (kept in sync with the DB-persisted
  setting) so the decision doesn't need an async DB round trip on every
  close click.
- `tauri-plugin-single-instance` prevents duplicate processes; a second
  launch focuses the existing window instead.
- `tauri-plugin-autostart` implements "launch at Windows startup",
  surfaced in Settings.
- `tauri-plugin-window-state` persists the *main OS window's* own
  size/position/maximized state (distinct from our in-app floating
  windows, which have their own SQLite-backed persistence).

These Windows-specific behaviors (registry-based autostart, native tray,
DWM transparency) cannot be *fully* exercised inside this project's Linux
build/verification environment — see `docs/WINDOWS_BUILD.md`.

## Database

See `docs/DATABASE.md` for full schema documentation. Summary: Rust owns
a bundled (no system dependency) SQLite database via `rusqlite`, with a
hand-rolled migration runner (`src-tauri/src/db/mod.rs`) that applies
numbered `.sql` files from `src-tauri/migrations/` exactly once, tracked
in a `schema_migrations` table. Phase 1 actively uses `settings`,
`window_states`, and (as of Phase 2) `widgets`; a second migration
creates the full schema for every future module (tasks, books,
music_tracks, ai_conversations, ...) so later phases are additive. A
third, Phase 2 migration (`0003_window_state_memory.sql`) adds
`window_states.is_open` so a closed window's last rect can be kept
instead of deleted. A fourth, Phase 3 migration
(`0004_felix_ai.sql`) adds the full FELIX AI schema — see
`docs/FELIX_AI.md` and `docs/DATABASE.md`. A fifth, Phase 4 migration
(`0005_lifeos.sql`) extends the Planner/Wellness tables
`0002_future_modules.sql` created and adds the rest of LIFEOS's schema —
see `docs/LIFEOS.md` and `docs/DATABASE.md`.

## FELIX AI (Phase 3)

Full design, data flow, and what is/isn't verifiable in this environment
live in **`docs/FELIX_AI.md`**. In short, relative to the layering above:

- `src-tauri/src/ai/` is a new backend-only module: provider trait +
  OpenAI/Anthropic implementations, SSE parsing, credential storage,
  conversation/memory/personality/tool data access. None of it is
  reachable from the frontend except through `src-tauri/src/commands/ai.rs`'s
  Tauri commands — the frontend never holds an API key or calls a
  provider's HTTPS endpoint directly, the same "Rust owns the outside
  world" rule every other module in this architecture already follows
  (compare `services/db.ts`, `services/system.ts`).
- `src/modules/felix-ai/` and `src/stores/aiStore.ts` follow the same
  module/store pattern as every other app in `src/modules/` — `AiId`
  flips from `"placeholder"` to `"available"` in `registry.ts` exactly as
  the "Adding a new module" section above describes.
- `src/modules/settings/AiSettingsSection.tsx` is additive to the
  existing `SettingsModule.tsx`, the same way Phase 2's Dock/Desktop
  sections were — it reuses that file's exported `Section`/`Toggle`
  primitives rather than inventing new ones.
- The desktop tool-calling bridge (`src/modules/felix-ai/ToolBridge.tsx`)
  is the one new cross-cutting piece: it lets the AI call into
  `windowStore`, `themeStore`, and `settingsStore` the same way a human
  clicking the dock or Settings would, gated by the same permission model
  described in `docs/FELIX_AI.md`.

## LIFEOS (Phase 4)

Full design, data flow, and what is/isn't verifiable in this environment
live in **`docs/LIFEOS.md`**, **`docs/CALENDAR_ARCHITECTURE.md`**, and
**`docs/REMINDER_ENGINE.md`**. In short, relative to the layering above:

- `src/modules/lifeos/` is one new module directory following the exact
  same "Adding a new module" recipe above, except it repurposes two
  already-registered `AppId`s (`planner`, `wellness`) rather than
  introducing new ones — both flip from `status: "placeholder"` to
  `"available"` in `registry.ts`, and both render the same
  `LifeOsModule` component (one pre-focused on its Wellness section via
  a default-parameter trick) rather than being two separate modules.
  LIFEOS is one cohesive app with 11 internal sections and its own
  sidebar nav, not 11 separate dock apps — see `docs/LIFEOS.md`.
- `src-tauri/src/lifeos_types.rs`, `src-tauri/src/recurrence.rs`,
  `src-tauri/src/reminder_scheduler.rs`, and
  `src-tauri/src/commands/lifeos_*.rs` are new backend-only pieces
  following the same "Rust owns the outside world" rule as every other
  module — the frontend never computes a recurrence expansion or decides
  when a notification fires; it only calls typed commands and reacts to
  the `felix://notification-created` event the scheduler emits.
  `reminder_scheduler::spawn()` is started once in `main.rs`'s
  `.setup()`, alongside the existing tray/autostart setup, and runs for
  the lifetime of the process independent of any window being open —
  see `docs/REMINDER_ENGINE.md` for why this is what makes reminders
  restart-safe.
- `src/services/lifeos.ts` and `src/stores/lifeosStore.ts` follow the
  same typed-wrapper-plus-zustand-store pattern as every other
  module's service/store pair in this project.
- LIFEOS's visual design is a new CSS utility layer
  (`src/modules/lifeos/lifeos.css`) layered strictly on top of the
  existing `var(--felix-*)` theme tokens — never a new hardcoded color —
  so it re-skins automatically across every seasonal theme exactly like
  every other themed surface in this app, per the theme engine section
  above.
- Eight new FELIX AI tools (`create_event`, `get_today_schedule`,
  `get_week_summary`, `log_habit`, `log_water`, `log_exercise`,
  `complete_skincare_routine`, `create_reminder`) extend Phase 3's fixed
  tool catalog, inheriting its confirmation/permission model unchanged —
  see `docs/FELIX_AI.md` for that model and `docs/LIFEOS.md` for which
  of the eight are confirmation-free reads vs. confirmation-gated
  writes.
- Eight new widget types extend Phase 2's widget system
  (`widgetTypes.ts`, `widgetRegistry.ts`) with zero changes to
  `WidgetLayer.tsx`'s rendering or the desktop context menu's gallery
  mechanism — adding a widget kind remains "one registry entry plus one
  component," the same pattern Phase 2 established.
