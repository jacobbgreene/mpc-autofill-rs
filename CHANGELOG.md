# Changelog

## 0.2.1

- Upgraded the **Card inspector** (`CardPreview`) to display true-to-print
  63×88 mm cards by trimming MPC's 1/8" print bleed (`816×1110` → `744×1038`),
  adding proportional 3 mm die-cut rounded corners and theme-aware card rim
  shadows, and removing the top/bottom gray letterbox bars.
- Added an anchored **Printed card / Full bleed** view toggle in the card
  inspector with a dimmed bleed mask, dashed cut-line (`63×88 mm`), and inner
  safe-area guide, plus a quiet sidebar note when an approved local image does
  not match MPC's bleed proportions.
- Applied consistent bleed-trimmed card framing across the deck browser grid,
  artwork gallery, deck editor, header common cardback, and saved deck covers
  (display-only; downloaded and uploaded print files remain untouched).

## 0.2.0

- Redesigned the desktop interface around a modular design system
  (`frontend/src/styles/`) and a sticky application header with a consolidated
  action menu.
- Unified the start screen into a **Home Hub** pairing quick-start import,
  paste, open, and drag-and-drop actions directly with **Saved decks**.
- Upgraded the order workspace with card sorting (deck order, name, lowest DPI,
  and quantity), persistent grid density options (compact, comfortable, large),
  DPI quality indicators, and a pinned common card-back summary beside
  **Start autofill**.
- Added a dedicated **Print settings** dialog for updating deck name, cardstock,
  and finish inline from the order header, plus a **Draft review** view for
  inspecting and resuming unfinished XML decks.
- Upgraded the **Card inspector** with Left/Right keyboard navigation, position
  indicators, and DPI quality display, alongside a refreshed **Decklist Studio**
  and **Artwork Gallery**.
- Replaced the appearance dropdown with a keyboard-accessible visual theme
  swatch picker grouped into light and dark appearances.

## 0.1.6

- Reconcile the v0.1.1–v0.1.2 release branch with v0.1.3–v0.1.5. The latter
  releases branched from v0.1.0 and omitted the earlier editor, theme, security,
  accessibility, and test improvements.
- Restore all ten appearances, the live decklist/artwork workspace, line-specific
  corrections, artwork retention, attention filters, preview retries, and
  responsive keyboard-accessible controls.
- Restore explicit local-image consent and private snapshots, bounded import and
  image processing, private source-specific caches, isolated browser ownership,
  and cancellable shutdown with bounded cleanup.
- Restore native window closing without re-entering the close-request handler
  or blocking the UI thread. Keep unsaved-work confirmation, allow retry after
  an error, and cap background cleanup so a stalled operation cannot pin exit.
- Preserve favorite card backs, automatic XML saving, incomplete XML decks,
  legacy draft imports, and the GPLv3 licensing/attribution from later releases.
  Incomplete imports now have a separate **Save incomplete deck** action; complete
  imports use **Create deck**. Resumed imports retain their saved artwork.
- Apply import bounds and artwork validation to the newer draft format too.
- Update Vite and networking dependencies to address newly published security
  advisories before rebuilding the release packages.
- Restore browser, native lifecycle, dependency security, and Nix build checks.
  Release builds require every earlier version tag to be in their ancestry.

## 0.1.2

Changes since 0.1.1:

- Local artwork now requires explicit native approval before it can be read,
  previewed, or uploaded. Approved images use a private session snapshot, so
  changing the original file cannot silently change the upload.
- Hardened order imports, image downloads, decoding, and cache access with size
  limits, source-specific cache names, and protections against linked files and
  path traversal. Failed or incomplete downloads remain retryable.
- Automation uses an exclusively locked browser profile. Closing its browser
  stops the operation and returns to editing; app shutdown bounds cleanup and
  leaves unrelated browser windows alone. Chrome's sandbox and certificate
  validation remain enabled.
- Local and remote artwork with matching identifiers keep separate previews and
  progress. Replacing or reapproving local images refreshes the displayed snapshot.
- Added Blue, Purple, Pink, Orange, Teal, Sand, and Midnight appearances. Renamed
  Zero to Green, preserving existing preferences through migration.
- Clearer artwork loading and failure messages, including how to retry or review
  a local image.
- Reduced repeated rendering work while scrolling loaded decks. Larger decks may
  take slightly longer to render initially.
- Updated compatible Tauri dependencies, added dependency audits and native
  package checks, and backported the upstream GLib iterator security fix.

Upgrade notes:

- The new dedicated automation browser profile requires signing in again on the
  first autofill after upgrading. The previous profile is left untouched.
- Local artwork approval expires when another order opens or the app exits.
  Reopen **Review local images** to approve it again.
- Packages target Windows and Linux on x64. Windows installers remain unsigned.
  Signed-in MakePlayingCards uploads require separate manual acceptance testing.
