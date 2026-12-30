# ArcReborn Task List

## To Do
- [ ] (Optional v1.1) Run `npm run install-vivaldi` and live-verify inside Vivaldi `8.3.4191.64`
- [ ] (Optional v2) Add Arc Peek link preview overlay and edge-hover auto-reveal
- [ ] (Optional v2) Add Vivaldi Bookmark Folder sync backing for Pinned Tabs & Folders

## In Progress
- (none)

## Done
- [x] Run final verification checks and commit v1 implementation on `feature/v1-core-arc-sidebar`
- [x] Fix broken `src/actions.js` import path (`./constants.js`), mount sidebar in `#main > .inner` (`order: -1`), hide `.tabbar-wrapper`, and add module-graph smoke test
- [x] Fix sidebar vertical scrolling (`min-height: 0` + `scrollTop` preservation), numeric/Promise Vivaldi workspace handling + `+` Create Space / Delete Space UI, drag-resize handle with persisted width, and persistent collapsed `⟩` expand handle (`Alt+Shift+S`)
- [x] Render Vivaldi inline SVG workspace icons safely (sanitized `DOMParser`), add floating `Arc ⇄` restore pill when in native Vivaldi mode, and switch keyboard shortcuts to `event.code` for macOS Option-key compatibility
- [x] Keep `Cmd+T` new tabs in the active Space (`notifyActiveWorkspace` + `onCreated` relocate guard) and support drag-and-drop tabs / pinned items / folders onto Space buttons (`vivaldi.tabsPrivate.move`)
- [x] Add Dia `Bookmarks` & Arc `StorableSidebar.json` workspace importer (`src/core/import-parser.js`, `scripts/export-spaces.mjs`, and `Import Dia / Arc JSON` button in `◫` drawer)
- [x] Fix website favicons (`src/core/favicon-url.js`) with `liveTab.favIconUrl` → stored favicon → Google S2 → Vivaldi `chrome://favicon2` → `/favicon.ico` multi-fallback loading
- [x] Fix Pinned/Favorite clicks opening duplicate tabs (bind newly created & pinned tabs immediately, double-click guard, multi-Space binding preservation, `pendingUrl` & `www.` normalization)
- [x] Enable drag-and-drop reordering within a Space for Today tabs (`chrome.tabs.move`), Pinned items/folders (`before`/`after`/`inside`), and Favorites tiles
- [x] Fix extension popup & fullscreen layering, add sidebar drag-to-tile split view (`vivExtData.tiling`), replace blocked `window.prompt()` with inline modal, and build full inline Workspace Manager (create/rename/delete/emoji picker)
- [x] Fix literal `null` text node above Spaces bar, make drag-to-tile unmistakable (`⊞ Tile` zone + 1-click `⊞` button + `tiling: null` untile), and add Space icon editor & `↑`/`↓` position reordering (`STORAGE_KEYS.SPACE_META`)
- [x] Add Arc/Dia right-click context menus (`src/ui/context-menu*.js`, `src/tab-menu-actions.js`), browser-window `⊞ Split Left / Right` drop overlay, and Save/Restore/Export Space Layouts (`src/core/layout-snapshot.js`)
- [x] Display all tiled tabs side-by-side in the sidebar (including Pinned+Today and Pinned+Pinned), fix Export JSON via `showSaveFilePicker` / `chrome.downloads` / clipboard fallback, and add `🧩` Extensions panel (`src/adapters/extensions-adapter.js`, `src/ui/extensions-panel.js`)
- [x] Upgrade Export JSON to export **all Spaces** (`exportAllSpacesBundle`) and replace Extensions management panel with a compact inline Active Extensions action strip right below the URL pill (with `Manage` in `◫` drawer)
- [x] Render tiled Pinned tabs side-by-side directly in the Space/Pinned section without duplicating them in Today (`buildSpaceTileState` + `renderPinnedTileGroup`)
- [x] Fix active extensions discovery & execution using Vivaldi's native `vivaldi.extensionActionUtils` + `<webview>` extension popup (`src/core/extension-model.js`, `src/ui/extension-popup.js`) and allow up to 5 Favorites per row
- [x] Fix extension popup closing when clicking inside its `<webview>` (ignore focus moves into the popup webview and toggle cleanly on icon click)
- [x] Add Arc-style Back (`←`), Forward (`→`), and Reload (`↻`, Shift+Click for hard reload) navigation buttons to the sidebar header
- [x] Add crisp closed/open SVG folder icons, larger folder chevron, and saved-tab count badge on collapsed folders
- [x] Fix nested folder indentation with structural `.arc-folder-children` indent and subtle vertical tree guide line
- [x] Add "Edit URL..." right-click context menu action for Pinned items, Favorites, and Today tabs
- [x] Add "↻ Reload UI" button inside the settings drawer (Shift+Click for full soft restart via vivaldi://restart)
- [x] Pin Favorites permanently at the top of the sidebar and move active extensions into an expandable tray next to the URL pill
- [x] Fix "↻ Reload UI" using vivaldi.runtimePrivate.restart() (Shift+Click for instant CSS hot-reload) and move Back/Forward/Reload buttons to the right side of the sidebar header
- [x] Fix local network & saved favicons: detect all private/LAN hosts in isLocalHost, try /favicon.ico before chrome://favicon2 for local hosts, and auto-persist liveTab.favIconUrl onto Favorites and Pinned items
- [x] Create project scaffold (`.gitignore`, `package.json`, `TASK_LIST.md`)
- [x] Initialize git repository and feature branch (`feature/v1-core-arc-sidebar`)
- [x] Write constants and pure core modules (`src/constants.js`, `src/core/*`)
- [x] Build Vivaldi privileged API & storage adapters (`src/adapters/*`)
- [x] Build UI layer, styles, actions, and bootstrap (`src/ui/*`, `src/styles/arc-reborn.css`, `src/actions.js`, `src/main.js`)
- [x] Build safe CLI patcher and installer (`scripts/patcher.js`, `scripts/install.mjs`)
- [x] Write Node unit tests (`tests/*.test.js`) — 19/19 passing
- [x] Refactor oversized files so all JS files are strictly under 300 lines
- [x] Write `README.md` with install, dry-run, shortcuts, update, and debug instructions
