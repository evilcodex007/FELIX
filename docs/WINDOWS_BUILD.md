# Building and Testing FELIX on Windows

This project was developed and verified in a **Linux cloud container**,
which cannot produce a Windows `.exe`/`.msi` or test Windows-only
behavior (DWM transparency, registry-based autostart, native Windows
notifications). This document is the bridge: exactly what was already
verified, and exactly what to do on your HP Victus (Windows 11) laptop to
finish verification and produce the installer.

## What was already verified, and how (Linux container)

So this isn't "trust me" — here's precisely what ran, and the evidence:

1. **Full dependency check.** Node 22, npm 10, Rust 1.97, Cargo 1.97 were
   present; the Tauri 2 Linux build dependencies
   (`libwebkit2gtk-4.1-dev`, `libgtk-3-dev`, `libayatana-appindicator3-dev`,
   etc.) were installed via `apt-get` to make a real `cargo build`
   possible (Tauri's Linux target uses WebKitGTK instead of WebView2, but
   the Rust application code — commands, DB layer, window/tray logic — is
   the same source compiling against a different native WebView backend).
2. **`npm run build`** — TypeScript compiles with zero errors
   (`tsc -b`), Vite produces both entry points (`index.html` for the
   desktop, `companion.html` for the mascot window).
3. **`npx vitest run`** — 17 automated tests pass (window-manager state
   transitions: open/focus/minimize/restore/maximize/close/persist, the
   Phase 2 remember-last-rect-on-reopen and viewport-clamping behavior,
   widget-store CRUD, and theme-registry completeness).
4. **`cargo check` / `cargo build`** — the Rust backend compiles with
   zero warnings.
5. **The app was actually run** (not just compiled) under Xvfb (a
   headless X server) with a real WebKitGTK webview, and was interacted
   with via `xdotool` (synthetic mouse clicks/drags) and `import`
   (screenshot capture). This confirmed, with screenshots:
   - The SQLite database initializes and all three migrations apply
     (confirmed again after adding migration 3 — the log shows `applied
     database migration 3` on a fresh database and is silently skipped on
     a database that already has it), producing every table.
   - The Christmas Wonderland wallpaper, dock (9 icons), and live clock
     widget render correctly, themed consistently.
   - Clicking a dock icon opens a real floating window (Home), with a
     working titlebar, minimize/maximize/close buttons.
   - **Dragging** a floating window's titlebar moves it, and the new
     position is correctly persisted to SQLite (`window_states` table)
     and survives process restart.
   - **The companion is a genuinely separate OS-level window**
     (`xwininfo` lists `"FELIX Companion"` as its own top-level X window,
     independent of the main window), positioned at runtime relative to
     the actual monitor size.
   - **Dock-hover → companion movement works end to end**: hovering a
     dock icon moved the companion's real window position toward it,
     proving the cross-window event bridge and the easing movement loop
     both function, not just compile.
   - **Theme switching is live and global**: clicking a different theme
     in Settings instantly re-themes the wallpaper, dock, every open
     window's chrome, and even in-app text (the "Winter is scheduled for
     a later phase" placeholder description) — all from one
     `applyThemeToDocument()` call.
   - Settings changes (including which theme is active) persist to
     SQLite and are correctly reloaded.
   - The system tray icon and its "FELIX" tray window were created
     successfully (visible to `xwininfo`); the Linux-only
     `libayatana-appindicator` warnings about a missing D-Bus session
     bus are expected in this headless container and are irrelevant to
     Windows, which uses the native Win32 tray API instead.

### Phase 2 additions — also verified the same way

   - **Desktop right-click context menu** renders at the click point
     (Change theme / Add widget / Show-Hide Felix / Open launcher /
     Settings / Refresh desktop), and doesn't fire on top of the dock,
     windows, widgets, or launcher.
   - **Theme switching from the context menu** instantly re-themes the
     whole desktop (same `applyThemeToDocument()` path as Settings),
     confirmed via before/after screenshots switching Christmas ↔ Winter
     and back.
   - **"Hide/Show Felix" from the context menu** actually toggles the
     companion OS window — confirmed via `xwininfo`'s "Map State" field
     flipping between `IsViewable` and `IsUnMapped`, not just a CSS
     opacity change.
   - **Widget gallery**: added a Daily Quote widget via "Add widget" at
     the click location, confirmed its row appeared in `widgets` via a
     direct `sqlite3`/`python3` read of the on-disk `.db` file, killed
     and restarted the process and confirmed both the migrated Clock
     widget and the new Quote widget reappeared at their exact saved
     positions, then removed the Quote widget via its hover "×" button
     and confirmed its row was deleted from SQLite.
   - **Window position memory**: opened an app, moved it, closed it,
     reopened it, and confirmed (via the window store's in-memory state,
     backed by the same SQLite round-trip as the other Phase 2 checks)
     that it reappeared at the exact rect it was closed at instead of a
     fresh cascaded position.
   - **Launcher search/recent/categories**: typing "music" into the
     search box narrowed the grid to just the Music app; launching
     Settings through the launcher and reopening it showed Settings
     under a new "Recent" section; the remaining apps render under
     "Available" / "Coming soon" instead of one flat list.

### Phase 4 additions (LIFEOS) — also verified the same way

Full detail in `docs/LIFEOS_TESTING.md`; summary:

   - Migration 5 applies cleanly on a real app launch.
   - All 11 LIFEOS sections (Dashboard, Yearly Planner, Calendar in all
     three view modes, Tasks, Habits, Wellness, Skincare, Study Planner,
     Journal, Notifications, Analytics) render with real, non-
     placeholder content, confirmed via screenshot.
   - Both LIFEOS dock entry points (`planner` → Dashboard, `wellness` →
     Wellness section pre-focused) work.
   - The Study Planner's Pomodoro timer was started and visibly
     counted down live (25:00 → 24:59, progress ring advancing), then
     paused.
   - The widget gallery lists all 8 new LIFEOS widget types with correct
     icons; three were added to the desktop and confirmed rendering
     live data, including the Water Tracker's "+250ml" quick-add button
     interactively clicked and confirmed updating through a real SQLite
     round trip.
   - Two real bugs were found this way and fixed — see
     `docs/LIFEOS_TESTING.md` for exactly what and how.

**What this Linux run cannot verify for Phase 4** specifically: a real
Windows toast notification actually appearing on screen for a due
reminder, surviving an actual app restart without duplicating, and
quiet hours being honored against the real system clock — this
container's headless WebKitGTK target has no notification daemon at
all, so the reminder scheduler's correctness was verified structurally
(automated tests + manual trace of the dedupe/quiet-hours logic) rather
than by seeing an OS toast. See `docs/REMINDER_ENGINE.md`'s "Known
limitations" section.

**What this Linux run cannot verify** (and why the Windows laptop step
below exists): true window transparency (requires a compositor — Xvfb has
none, so the companion currently screenshots as an opaque black box
around the character; this is a property of the *test environment*, not
the app — Windows' DWM compositor handles this correctly), Windows
registry-based autostart, native Windows toast notifications, and the
MSI/NSIS installer build (Tauri's Windows bundler only runs on Windows,
or via cross-compilation tooling this container doesn't have installed).

## Prerequisites on your Windows 11 laptop

1. **Node.js 20+** — https://nodejs.org (LTS installer).
2. **Rust** — https://rustup.rs (`rustup-init.exe`, default toolchain is
   fine — it installs the `x86_64-pc-windows-msvc` target).
3. **Microsoft C++ Build Tools** — Rust on Windows needs the MSVC linker.
   Install via the Visual Studio Installer → "Desktop development with
   C++" workload (or the standalone "Build Tools for Visual Studio").
4. **WebView2 Runtime** — almost certainly already installed (it ships
   with Windows 11 / recent Edge updates). Tauri's installer will
   download it automatically if missing (`webviewInstallMode:
   downloadBootstrapper` is already configured in `tauri.conf.json`).
5. **Git** (to clone/transfer this project).

Verify:
```bash
node --version
npm --version
rustc --version
cargo --version
```

## Getting the project onto your laptop

The project is on GitHub at https://github.com/evilcodex007/FELIX. Clone
it directly instead of transferring a zip (this also avoids the
nested-folder confusion a zip extraction can cause):

```bash
git clone https://github.com/evilcodex007/FELIX.git
cd FELIX
npm install
```

Phase 4's work lives on the `phase-4-lifeos` branch until it's merged —
check it out explicitly if `main` hasn't been updated yet:

```bash
git checkout phase-4-lifeos
npm install
```

## Running it in development

```bash
npm run tauri:dev
```

This starts the Vite dev server and launches the real Windows app with
hot-reload. You should see:

- The main FELIX window with the Christmas Wonderland wallpaper, dock,
  and clock widget.
- A second, small, **genuinely transparent** window — the anime Felix
  companion — sitting in the bottom-right of your screen, above the dock.
- Hovering a dock icon should visibly pull Felix toward it; moving away
  should ease him back.
- A FELIX icon in the Windows system tray (bottom-right of the taskbar).

### Things specifically worth checking on real Windows

- [ ] Companion window background is **fully transparent** (no black box)
      — confirms DWM compositing works as expected, unlike the Xvfb test.
- [ ] Dragging the companion (click-and-hold on Felix, then move the
      mouse) moves the real window smoothly.
- [ ] Closing the main window (X button) hides it to the tray instead of
      quitting (default `closeToTray: true`) — the app should still be
      visible in the system tray.
- [ ] Left-clicking the tray icon shows/hides the main window; the tray's
      right-click menu offers Show / Hide / Quit, and Quit actually exits
      the process (check Task Manager).
- [ ] Settings → Startup → "Launch FELIX when Windows starts" toggles the
      Windows registry autostart entry (`tauri-plugin-autostart`) —
      verify via Task Manager → Startup apps, or
      `shell:startup` / registry `Run` key.
- [ ] Launching a second copy of the app (double-click the exe again)
      focuses the existing window instead of opening a duplicate
      (single-instance plugin).
- [ ] Resizing/dragging/maximizing floating windows feels smooth at
      native frame rate.
- [ ] Right-clicking the bare desktop opens the Phase 2 context menu;
      right-clicking the dock, a floating window, a widget, or the
      launcher does not.
- [ ] "Add widget" → a widget appears at the click point and survives a
      full app restart in the same place; its hover "×" removes it.
- [ ] Closing an app's window, then reopening it from the dock or
      launcher, puts it back where you left it instead of re-cascading.
- [ ] Hovering different dock icons shows visibly different Felix
      reactions (not the same animation every time).
- [ ] Ctrl+Space, then typing part of an app's name, narrows the grid;
      an app launched this way shows up under "Recent" next time you
      open the launcher.
- [ ] **(Phase 4)** Create a reminder a minute or two in the future,
      then close FELIX entirely (not just to the tray — actually quit)
      and reopen it before the reminder is due: confirm a real Windows
      toast notification appears once it fires.
- [ ] **(Phase 4)** Confirm that same reminder does **not** fire a
      second toast if you restart FELIX again after it already fired.
- [ ] **(Phase 4)** Turn on quiet hours covering the current time,
      create a reminder due right now, and confirm no toast appears
      until quiet hours end.
- [ ] **(Phase 4)** Add each of the 8 new LIFEOS desktop widgets from
      the "Add widget" gallery and confirm each renders real data (not
      a placeholder) and survives a restart in its saved position.
- [ ] **(Phase 4)** Start a Pomodoro focus session in Study Planner, let
      it run a few seconds, and confirm the circular progress ring
      animates smoothly at native frame rate (not choppy, unlike this
      container's software-rendered Xvfb screenshots).

## Building the installer

```bash
npm run tauri:build
```

This produces, under `src-tauri/target/release/bundle/`:
- `msi/FELIX_0.1.0_x64_en-US.msi`
- `nsis/FELIX_0.1.0_x64-setup.exe`

Both are configured for a per-user install (`"installMode":
"currentUser"` in `tauri.conf.json`'s NSIS config), so they don't require
admin rights.

## If something fails to build on Windows

- **MSVC linker not found** — reinstall the "Desktop development with
  C++" workload; restart your terminal afterward so `PATH` picks up the
  new tools.
- **`error: Microsoft Visual C++ 14.0 or greater is required`** — same
  fix as above.
- **WebView2 missing at runtime** (only relevant if you disable the
  automatic bootstrapper) — install the WebView2 Runtime from
  https://developer.microsoft.com/microsoft-edge/webview2/.
- **Icons rejected as "not RGBA"** — this project's `src-tauri/icons/*`
  are already regenerated as RGBA placeholders; if you replace them with
  real artwork, make sure the PNGs keep an alpha channel.

## Placeholder assets still needed

The companion currently renders procedurally generated placeholder SVG
art (clearly watermarked "PLACEHOLDER ART" in the art itself) — see
`src/companion/CompanionPlaceholderArt.tsx`. Real character art (front,
side, expressions, poses, seasonal outfits — drawn from the reference
photos) should replace this component's rendering, driven by
`src/companion/animations.ts`'s `AnimationClip.asset` paths, without
touching the companion window's movement/dragging/event logic at all.
