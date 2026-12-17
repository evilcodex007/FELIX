# FELIX — Architecture

This document describes how the Phase 1 foundation is built, and the seams
left for Books, Music, Planner, FELIX AI, Stray Kids and the rest of the
spec's modules to attach to without rewriting anything here.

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
  desktop/        Desktop.tsx, Wallpaper.tsx, AppLauncher.tsx, ambient effects
  dock/           Dock.tsx, DockIcon.tsx (incl. dock-hover → companion bridge)
  windows/        WindowManager.tsx, FloatingWindow.tsx (react-rnd based)
  widgets/        Desktop widgets (ClockWidget today; more later)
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
  maximize, close) to SQLite via `src/services/db.ts`, so layout survives
  a restart.
- Is rendered by `src/windows/WindowManager.tsx` → one `FloatingWindow`
  (built on `react-rnd`) per entry.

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
in a `schema_migrations` table. Phase 1 actively uses `settings` and
`window_states`; a second migration creates the full schema for every
future module (tasks, books, music_tracks, ai_conversations, ...) so later
phases are additive.
