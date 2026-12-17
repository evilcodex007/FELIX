# FELIX — Development Status

Read this file at the start of any new development session before
continuing. Last updated: Phase 1 completion.

## Completed features (Phase 1)

- [x] Tauri 2 + React 18 + TypeScript + Rust project scaffolded, matching
      the spec's modular `src/` structure (desktop/dock/windows/widgets/
      companion/themes/modules/services/stores/types).
- [x] Premium Christmas Wonderland theme: hand-drawn SVG wallpaper (night
      sky, moon, snow-dusted hills, pine trees, fairy lights), restrained
      CSS snowfall, burgundy/forest/gold palette applied consistently to
      dock, windows, and widgets via CSS custom properties.
- [x] Customizable wallpaper layer, swappable per theme.
- [x] Functional dock: 9 app icons, hover scale/lift animation, tooltip
      with phase label for unimplemented apps, open/focused indicator dot.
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
      37 tables across 2 migrations (Phase 1's `settings`/`window_states`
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
- [x] Automated tests: 11 vitest tests (window store state machine, theme
      registry completeness), passing.
- [x] Full TypeScript build (`tsc -b`) with zero errors; full Rust build
      (`cargo check`/`cargo build`) with zero warnings.

## Verified how

See `docs/WINDOWS_BUILD.md`'s "What was already verified" section for the
exact commands run and what each screenshot/log proved, inside this
project's Linux cloud container (Tauri's Linux/WebKitGTK target, used as
a stand-in since this container cannot build or run Windows binaries).
**The Windows-specific pieces below are architected and code-complete,
but need a pass on your actual HP Victus laptop** — that document also
lists exactly what to check there.

## Known limitations / honest gaps

- Companion art is a procedural placeholder (clearly watermarked), not
  the final painted character sheet.
- Companion window transparency could not be visually confirmed on Linux
  (no compositor in the headless test environment) — architecturally
  correct, needs a Windows-side look.
- Desktop widgets: only one widget (Clock) is implemented; its position
  persists to `localStorage`, not yet the `widgets` SQLite table (which
  exists and is ready for this — a follow-up, not an architecture gap).
- Dock position/size settings exist in the data model and Settings UI but
  the Dock component itself is still hardcoded to "bottom" — left/right
  dock layout is a small follow-up, not implemented this phase.
- Companion enable/disable toggle exists in Settings but doesn't yet
  show/hide the actual companion OS window (needs a Tauri command to
  toggle window visibility from the setting — straightforward, not done
  in Phase 1).
- No MSI/NSIS installer has actually been produced yet (requires building
  on Windows — see docs/WINDOWS_BUILD.md).
- `npm audit` is clean (0 vulnerabilities) as of this writing.

## Important architectural decisions

- **Settings as one JSON blob column**, not one SQLite column per field —
  matches the `AppSettings` TS/Rust struct exactly, trivial to extend
  without a migration for every new setting. Window layout, by contrast,
  uses real columns (`window_states`) since it's queried/filtered more
  meaningfully.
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
- **Phase-2 schema shipped in Phase 1** (`0002_future_modules.sql`) — a
  deliberate bet that it's cheaper to design the full data model once,
  now, than to retrofit it under five separate future features. If a
  table's shape turns out wrong once a feature actually uses it, an
  `ALTER TABLE` migration fixes it then — nothing here is a hard
  commitment, just a head start.

## Exact next steps

1. **You**: follow `docs/WINDOWS_BUILD.md` to run `npm install` + `npm run
   tauri:dev` on your HP Victus laptop, and walk the verification
   checklist there (transparency, tray, autostart, drag feel).
2. Wire the Settings "Show Felix on the desktop" toggle to an actual
   Tauri command that shows/hides the `companion` window.
3. Move the Clock widget's persistence from `localStorage` to the
   `widgets` table, and make the Dock honor `dockPosition`/`dockSize`.
4. Begin Phase 5 (Planner + reminders + native notifications) against
   the `tasks`/`calendar_events`/`reminders`/`habits` tables already
   created in `0002_future_modules.sql`.
5. Commission/produce the real Felix character sheet (front, side,
   expressions, poses, seasonal outfits) from the reference photos, and
   wire it into `src/companion/animations.ts` + a new
   `CompanionArt.tsx` replacing the placeholder renderer.
