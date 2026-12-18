# Phase 4b Visual Quality Audit

A follow-up audit of the merged Phase 4b visual overhaul, run before Phase
5 (Books) begins, as requested. This was a real visual inspection, not a
build-passes check: the actual compiled Tauri binary was run under Xvfb
(no Windows machine available in this environment — see the caveat at the
end), every reachable screen was screenshotted, and each screenshot was
visually read for typography, spacing, alignment, contrast, and
consistency problems rather than assumed correct because the app launched.

## Defects found and fixed

1. **Clock widget overlapped by the launcher button** (`src/widgets/
   WidgetLayer.tsx`). The default/seeded Clock widget position (24, 24)
   sat directly under the launcher button (fixed at top-5/left-5, 44px),
   so the button visually cut through the "0" in the time. Fixed the
   default seed position to (24, 88), and added a one-time correction
   that nudges an *already-placed* Clock widget still sitting exactly at
   the old (24, 24) — never one the user has since moved themselves.

2. **Native `<select>` dropdowns unreadable** (`src/modules/settings/
   SettingsModule.tsx`). "Dock position" and "Animation intensity"
   rendered with the browser/webview's default light dropdown chrome —
   near-white background with the app's cream text color on top, close to
   illegible. Added `colorScheme: "dark"` so the native control itself
   renders dark, matching the rest of the app.

3. **Selected-theme card used a harsh flat outline.** The active state in
   the theme gallery was a plain 2px solid border with no depth, out of
   step with the rest of the design system's layered-shadow language.
   Replaced with a soft accent-colored glow (`boxShadow`) consistent with
   the shadow tokens used everywhere else, plus a hover lift.

4. **Generic, unfinished-looking placeholder screens**
   (`src/modules/PlaceholderModule.tsx`). Every not-yet-built module
   (Books, Music, Arcade, Study Studio, Creative Studio) showed a bare
   centered icon + title + text + pill — exactly the "generic/unfinished"
   look the design directive rules out, even though the *content* was
   honest (clearly labeled as not yet built, which is correct and is kept
   as-is). Gave it a soft ambient accent glow, the shared
   `.felix-empty-state` treatment with a glowing icon, editorial
   (serif) heading, and an "On the roadmap — Phase N" eyebrow-style badge
   instead of a plain gray pill.

5. **Window titlebars had no app icon** (`src/windows/FloatingWindow.tsx`).
   Every floating window showed only plain text in its titlebar, flatter
   than the dock (which does use icons). Added the app's own icon before
   the title, and switched the title to the display (serif) font for
   consistency with headings elsewhere.

6. **Window close button used a hardcoded red** instead of a theme
   token, so it wouldn't adapt if a future theme's danger color changed.
   Replaced with a `.felix-window-close` class driven by
   `var(--felix-danger)`.

7. **Widgets looked flat next to the dock/LIFEOS cards** — they had a
   border but no drop shadow, so they read as less "real" than other
   surfaces. Added a shared drop-shadow to the widget wrapper in
   `WidgetLayer.tsx` (via `filter: drop-shadow(...)`, which hugs each
   widget's actual rounded shape rather than a mismatched box-shadow).

8. **"Remind me every" label wrapped awkwardly to two lines**
   (`WellnessSection.tsx`) in the water-reminder row. Added
   `whitespace-nowrap` so it stays on one line next to its input.

## What was inspected and found already solid

- LIFEOS Dashboard and Wellness sections: editorial typography, layered
  card depth, progress rings, glowing empty-state icons, and the shared
  nav's active-state gradient all held up well under close inspection —
  no changes made here beyond the one wrapping fix above.
- FELIX AI chat: gradient message bubbles, avatar glyph, and the new
  empty state read correctly.
- Theme switching: cycled through the default theme, Midnight Manor
  (Halloween) and Festival of Lights (Diwali) live — wallpaper, ambient
  particles, dock recolor, and companion outfit all updated together
  with no stale colors left over from the previous theme.
- Desktop widgets correctly render *behind* floating windows and are
  partially visible at a window's edges when the window doesn't fully
  cover them — this is correct desktop-metaphor behavior, not a
  stacking bug, and was initially suspected as one before closer
  inspection ruled it out.

## Verified after fixes

- Re-ran the app from a clean restart and re-screenshotted the same
  views: clock widget no longer overlapped, dropdowns legible, titlebar
  icons present, placeholder screens no longer bare.
- `tsc -b`, `vite build`, `vitest run` (17/17), and `cargo check` all
  pass clean (only the same three pre-existing dead-code warnings from
  before this audit).

## Known gap — not fixable from this environment

This audit ran the actual compiled binary under Xvfb in a headless Linux
container, which has no compositor. True per-pixel window transparency
for the companion (and any Windows-specific chrome like native toast
notifications) still cannot be verified here and needs a pass on a real
Windows machine — this is the same gap called out after Phase 4 and the
first Phase 4b pass, not a new one.
