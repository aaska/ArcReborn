# ArcReborn

**ArcReborn** is a zero-dependency JavaScript + CSS UI Mod for **Vivaldi** that brings Arc Browser's 3-tier tab management workflow to Vivaldi while keeping 100% of Vivaldi's native features (Extensions, Tab Tiling, Web Panels, Quick Commands, Status Bar, and Workspaces) intact.

## What You Get in v1

- **3-Tier Arc Sidebar**
  - **Favorites Grid**: Persistent icon tiles across Spaces with active focus ring and drag-to-add support.
  - **Pinned Tabs & Nested Folders**: Per-Space collapsible folder tree wired to live tabs (click to focus or open, unload/reset without removing, drag & drop between folders).
  - **Today's Tabs**: Ephemeral tabs for the current Space below a divider with one-click **Clear** (sends tabs to Archive instead of losing them).
- **Spaces Switcher & Inline Workspace Manager**: Wired directly to Vivaldi Workspaces (`vivaldi.workspaces.list` + numeric/string `vivExtData.workspaceId`). Click **`+`** (or **`◫`**) to open the inline Space Manager where you can create Spaces with an emoji picker, rename, switch, or delete Spaces (rescuing open tabs back to Default) — zero blocked `window.prompt()` popups.
- **Drag-to-Tile Split View & Window Drop Overlay**: Drag any Today tab, Pinned item, or Favorite directly onto the **browser window** (`⊞ Split Left` / `⊞ Split Right`), onto the **center/right** of another Today tab, click **`⊞`**, or right-click → **`Open as Split`**. Hover a tiled row and click **`⊟`** (or right-click → **`Untile Tabs`**) to untile.
- **Arc / Dia Right-Click Context Menu**: Right-click any Today tab, Pinned item, Folder, Favorite tile, or Space icon for Pin/Unpin, Split View, Duplicate, Move to Space ▸, Move to Folder ▸, Copy Link, Rename..., Mute/Unmute, Unload, Close / Close Other Tabs / Close Tabs Below, and Save/Export Space Layout.
- **Save, Restore & Export All Spaces JSON**: Save snapshots of the active Space (Pinned items, nested folders, open Today tabs, tiled split groups, and Space color) inside the `◫` drawer or Space right-click menu, restore in 1 click, or export **all Spaces** (`Export All JSON`) via native Save dialog (`showSaveFilePicker` / `chrome.downloads` / clipboard fallback) for full re-import.
- **Active Extensions Action Strip**: Displays your enabled toolbar extensions (Bitwarden, Zotero, uBlock, etc., with live icons and badge counts) right below the URL bar pill so 1 click acts directly on the active window/tab (right-click for options; **`Manage`** lives in the `◫` drawer).
- **Resizable, Collapsible & Fullscreen-Safe**: Drag the right edge of the sidebar to resize (`180px`–`480px`, double-click to reset). Automatically hides in fullscreen, extension popup windows, and minimal-ui windows, with proper z-index so toolbar extension popups always appear above the sidebar.
- **Auto-Archive & Archive Drawer**: Configurable inactivity timeout (`12h`, `24h`, `7d`, `30d`, `Off`) that protects active, audible, pinned, and Favorite tabs, with one-click restore.
- **Centered Command Bar**: Frosted-glass overlay ranking open tabs, Favorites, Pinned tabs, Spaces, URL navigation, and web search.
- **Non-Destructive Toggle**: Press `Alt+Shift+A` (or click `⇄`) anytime to swap instantly back to Vivaldi's native tab bar.

## Installation (macOS / Linux / Windows)

> **Important:** ArcReborn does **not** touch `/Applications/Vivaldi.app` until you run `npm run install-vivaldi`. Always preview first with `--dry-run`.

```bash
# 1. Check detected Vivaldi path and current status
npm run status-vivaldi

# 2. Preview changes without modifying Vivaldi
npm run dry-run

# 3. Install (creates window.html.arcreborn.bak before patching)
npm run install-vivaldi
```

Restart Vivaldi after installing. To pass a custom Vivaldi resources directory:

```bash
node scripts/install.mjs install --vivaldi-dir "/path/to/resources/vivaldi"
```

### After a Vivaldi Update

Vivaldi updates overwrite `window.html` and wipe JS mods. Re-run:

```bash
npm run install-vivaldi
```

### Uninstall

```bash
npm run uninstall-vivaldi
```

Restores `window.html` from `window.html.arcreborn.bak` and removes the injected `arcreborn/` directory.

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Cmd+Shift+K` (or `Ctrl+Shift+K`) | Open Centered Command Bar |
| `Alt+Shift+S` (or `Cmd+Shift+S` / `Ctrl+Shift+S`) | Collapse / Expand Sidebar (also click the left-edge `⟩` handle when collapsed) |
| `Alt+Shift+A` | Toggle ArcReborn / Native Vivaldi Tab Bar |
| `Ctrl+1` … `Ctrl+9` | Switch Spaces (Vivaldi Workspaces) |

> **macOS note on `Cmd+T` / `Cmd+L`:** Vivaldi's native macOS menu bar intercepts `Cmd+T` and `Cmd+L` before page JavaScript receives them. You can use `Cmd+Shift+K` (or the sidebar `+ New Tab` / URL pill buttons) immediately, and optionally remap `Cmd+T` / `Cmd+L` in **Vivaldi Settings → Keyboard** if you prefer them unbound from the native bar.

## Architecture

- `src/constants.js` — centralized storage keys, timeouts, Space color presets, DOM IDs, and patch markers.
- `src/core/` — pure, DOM-free business logic (`workspace-model.js`, `sidebar-model.js`, `archive-manager.js`, `command-search.js`).
- `src/adapters/` — guarded wrappers around `chrome.*` and `vivaldi.*` APIs (`vivaldi-adapter.js`, `storage-adapter.js`).
- `src/ui/` — safe `textContent`-based DOM views (`sidebar-view.js`, `sidebar-sections.js`, `sidebar-favorites.js`, `sidebar-footer.js`, `command-bar-view.js`, `theme-manager.js`, `dom-utils.js`).
- `src/styles/arc-reborn.css` — layout and Arc styling scoped under `body.arcreborn-active`.
- `src/actions.js` & `src/main.js` — controller actions, event wiring, auto-archive scheduler, and bootstrap.
- `scripts/` — idempotent backup/patch/uninstall CLI (`patcher.js`, `install.mjs`).
- `tests/` — Node built-in test runner suite (`node:test`).

## Development & Debugging

```bash
npm test
```

To inspect ArcReborn live inside Vivaldi, open `vivaldi://inspect/#apps`, click **Inspect** on `window.html`, and check `window.__arcReborn` in DevTools Console.

## Importing Workspaces from Dia or Arc

Dia's live `tabs.db` is SQLCipher-encrypted, so ArcReborn imports cleanly from either **Dia's unencrypted `Bookmarks` JSON** or **Arc's `StorableSidebar.json`** (which preserves original Space emojis and folder hierarchy):

```bash
# Export from Arc (includes original emojis + nested folders + Favorites)
npm run export-arc

# OR export from Dia Bookmarks JSON
npm run export-dia
```

Both commands write `arcreborn-import.json` (gitignored so private links are never committed). Then open Vivaldi, click **`◫`** in the ArcReborn sidebar → **`Import Dia / Arc JSON`**, and select `arcreborn-import.json`. Re-importing is idempotent (duplicate URLs and Spaces are skipped/merged cleanly).

## Known Limitations

- **Per-Space Cookie Isolation**: Vivaldi Workspaces within a single window share one cookie jar. Separate cookies require separate Vivaldi Profile windows.
- **Vivaldi Updates**: Re-run `npm run install-vivaldi` after Vivaldi updates.
