import { DEFAULT_SPACE_ID, STORAGE_KEYS } from './constants.js';
import {
  activateTab,
  closeTabs,
  createTabInSpace,
  moveTabToSpace,
  notifyActiveWorkspace,
  saveState,
  saveWorkspacesList,
  switchWorkspace,
} from './adapters/vivaldi-adapter.js';
import { isArchivableTab } from './core/archive-manager.js';
import {
  mergeImportIntoState,
  parseImportPayload,
} from './core/import-parser.js';
import {
  createFolderNode,
  createPinnedItemNode,
  findNodeById,
  flattenPinnedItems,
  insertNode,
  moveNodeToFolder,
  removeNodeById,
  renameNode,
  toggleFolderCollapsed,
} from './core/sidebar-model.js';
import {
  clampSidebarWidth,
  normalizeWorkspaces,
  parseTabWorkspaceId,
} from './core/workspace-model.js';
import { applySidebarWidth } from './ui/sidebar-resizer.js';

export function createActions({
  state,
  getPinnedTree,
  setPinnedTree,
  render,
  refreshTabs,
  syncBodyClasses,
  updateSettings,
  archiveTabs,
  openCommandBar,
}) {
  const openingItems = new Set();

  function persistSidebarState() {
    return saveState({ [STORAGE_KEYS.SIDEBAR_STATE]: { collapsed: state.collapsed, width: state.sidebarWidth } });
  }

  async function openOrFocusItem(item, spaceId) {
    const boundId = state.bindings[item.id];
    const liveTab = item.liveTab || state.tabs.find((tab) => tab.id === boundId);
    if (liveTab) {
      await activateTab(liveTab.id);
      return;
    }
    if (openingItems.has(item.id)) {
      return;
    }
    openingItems.add(item.id);
    try {
      const created = await createTabInSpace(state.windowId, item.url, spaceId);
      if (typeof created?.id === 'number') {
        state.bindings = { ...state.bindings, [item.id]: created.id };
      }
    } finally {
      openingItems.delete(item.id);
    }
    await refreshTabs();
  }

  const actions = {
    onRequestRender: () => render(),
    getSidebarWidth: () => state.sidebarWidth,
    onOpenCommandBar: (initial = '') => openCommandBar(initial),
    onCopyUrl: (url) => navigator.clipboard?.writeText(url).catch(() => {}),
    onToggleCollapse: () => {
      state.collapsed = !state.collapsed;
      persistSidebarState();
      syncBodyClasses();
    },
    onResizeSidebar: (width) => {
      state.sidebarWidth = applySidebarWidth(clampSidebarWidth(width));
      persistSidebarState();
    },
    onToggleMod: () => updateSettings({ activeMod: !state.settings.activeMod }),
    onActivateTab: (tabId) => activateTab(tabId),
    onCloseTab: (tabId) => closeTabs([tabId]),
    onOpenFavorite: (fav) => openOrFocusItem(fav, state.activeSpaceId),
    onRemoveOrUnloadFavorite: async (fav) => {
      if (fav.liveTab) {
        await closeTabs([fav.liveTab.id]);
        return;
      }
      state.favorites = state.favorites.filter((item) => item.id !== fav.id);
      await saveState({ [STORAGE_KEYS.FAVORITES]: state.favorites });
      render();
    },
    onAddFavoriteFromTab: async (tabId) => {
      const tab = state.tabs.find((item) => item.id === tabId);
      if (!tab?.url) return;
      const node = createPinnedItemNode(tab.title, tab.url, tab.favIconUrl);
      state.favorites = [...state.favorites, node];
      state.bindings = { ...state.bindings, [node.id]: tabId };
      await saveState({ [STORAGE_KEYS.FAVORITES]: state.favorites });
      render();
    },
    onOpenPinned: (item) => openOrFocusItem(item, state.activeSpaceId),
    onUnloadPinned: (item) => (item.liveTab ? closeTabs([item.liveTab.id]) : null),
    onPinTab: async (tabId, folderId = null) => {
      const tab = state.tabs.find((item) => item.id === tabId);
      if (!tab?.url) return;
      const node = createPinnedItemNode(tab.title, tab.url, tab.favIconUrl);
      state.bindings = { ...state.bindings, [node.id]: tabId };
      await setPinnedTree(insertNode(getPinnedTree(), folderId, node));
      render();
    },
    onCreateFolder: async () => {
      const name = globalThis.prompt?.('Folder name:', 'New Folder');
      if (!name?.trim()) {
        return;
      }
      await setPinnedTree(insertNode(getPinnedTree(), null, createFolderNode(name)));
      render();
    },
    onRenameFolder: async (folder) => {
      const name = globalThis.prompt?.('Rename folder:', folder.title);
      if (!name?.trim()) {
        return;
      }
      await setPinnedTree(renameNode(getPinnedTree(), folder.id, name));
      render();
    },
    onToggleFolder: async (folderId) => {
      await setPinnedTree(toggleFolderCollapsed(getPinnedTree(), folderId));
      render();
    },
    onDeleteNode: async (nodeId) => {
      await setPinnedTree(removeNodeById(getPinnedTree(), nodeId));
      render();
    },
    onDropIntoFolder: async (payload, folderId) => {
      if (payload?.kind === 'tab') {
        await actions.onPinTab(payload.tabId, folderId);
      } else if (payload?.kind === 'pinned-node') {
        await setPinnedTree(moveNodeToFolder(getPinnedTree(), payload.nodeId, folderId));
        render();
      }
    },
    onClearToday: () => {
      const boundIds = new Set(Object.values(state.bindings));
      const targets = state.tabs.filter(
        (tab) => parseTabWorkspaceId(tab) === state.activeSpaceId && isArchivableTab(tab, boundIds)
      );
      archiveTabs(targets);
    },
    onRestoreArchived: (entry) =>
      createTabInSpace(state.windowId, entry.url, entry.spaceId || state.activeSpaceId),
    onClearArchive: async () => {
      state.archive = [];
      await saveState({ [STORAGE_KEYS.ARCHIVE]: state.archive });
      render();
    },
    onChangeArchiveHours: (hours) => updateSettings({ archiveHours: hours }),
    onSelectSpaceTheme: async (themeId) => {
      state.spaceThemes = { ...state.spaceThemes, [state.activeSpaceId]: themeId };
      await saveState({ [STORAGE_KEYS.SPACE_THEMES]: state.spaceThemes });
      render();
    },
    onSwitchSpace: async (spaceId) => {
      state.activeSpaceId = spaceId;
      render();
      await switchWorkspace(state.windowId, spaceId, state.tabs, state.activityMap);
    },
    onMoveTabToSpace: async (tabId, targetSpaceId) => {
      const tab = state.tabs.find((item) => item.id === tabId);
      if (!tab || !targetSpaceId || parseTabWorkspaceId(tab) === targetSpaceId) {
        return;
      }
      const sourceSpaceId = parseTabWorkspaceId(tab);
      const sibling = tab.active
        ? state.tabs.find((item) => item.id !== tabId && parseTabWorkspaceId(item) === sourceSpaceId)
        : null;
      await moveTabToSpace([tabId], targetSpaceId);
      if (tab.active && sibling) {
        await activateTab(sibling.id);
      } else if (tab.active) {
        state.activeSpaceId = targetSpaceId;
        await notifyActiveWorkspace(state.windowId, targetSpaceId);
      }
      await refreshTabs();
    },
    onMovePinnedToSpace: async (nodeId, targetSpaceId) => {
      const sourceSpaceId = state.activeSpaceId;
      if (!nodeId || !targetSpaceId || targetSpaceId === sourceSpaceId) {
        return;
      }
      const sourceTree = getPinnedTree(sourceSpaceId);
      const node = findNodeById(sourceTree, nodeId);
      if (!node) {
        return;
      }
      const targetTree = getPinnedTree(targetSpaceId);
      state.pinnedBySpace = {
        ...state.pinnedBySpace,
        [sourceSpaceId]: removeNodeById(sourceTree, nodeId),
        [targetSpaceId]: insertNode(targetTree, null, node),
      };
      await saveState({ [STORAGE_KEYS.PINNED_BY_SPACE]: state.pinnedBySpace });
      const items = node.type === 'folder' ? flattenPinnedItems(node.children) : [node];
      const liveIds = items
        .map((item) => state.bindings[item.id])
        .filter((id) => typeof id === 'number');
      if (liveIds.length > 0) {
        await moveTabToSpace(liveIds, targetSpaceId);
      }
      await refreshTabs();
    },
    onCreateSpace: async () => {
      const rawName = globalThis.prompt?.('New Space name:', '');
      const name = rawName?.trim();
      if (!name) {
        return;
      }
      const newSpace = {
        id: String(Date.now()),
        name,
        icon: name[0].toUpperCase(),
        iconType: 'text',
        svgMarkup: '',
        isDefault: false,
      };
      state.customSpaces = [...state.customSpaces, newSpace];
      state.workspaces = normalizeWorkspaces(state.workspaces, state.customSpaces);
      state.activeSpaceId = newSpace.id;
      await saveState({ [STORAGE_KEYS.CUSTOM_SPACES]: state.customSpaces });
      await saveWorkspacesList(state.workspaces);
      render();
      await switchWorkspace(state.windowId, newSpace.id, state.tabs, state.activityMap);
    },
    onImportSpaces: async (rawText) => {
      try {
        const bundle = parseImportPayload(rawText);
        const merged = mergeImportIntoState({
          bundle,
          existingWorkspaces: state.workspaces,
          existingCustomSpaces: state.customSpaces,
          existingFavorites: state.favorites,
          existingPinnedBySpace: state.pinnedBySpace,
          existingSpaceThemes: state.spaceThemes,
        });
        state.customSpaces = merged.customSpaces;
        state.workspaces = merged.workspaces;
        state.favorites = merged.favorites;
        state.pinnedBySpace = merged.pinnedBySpace;
        state.spaceThemes = merged.spaceThemes;
        const { spacesAdded, spacesMerged, favoritesAdded, itemsAdded } = merged.summary;
        state.importStatus = `Done: +${spacesAdded} spaces (${spacesMerged} merged), +${favoritesAdded} favorites, +${itemsAdded} pins`;
        await saveState({
          [STORAGE_KEYS.CUSTOM_SPACES]: state.customSpaces,
          [STORAGE_KEYS.FAVORITES]: state.favorites,
          [STORAGE_KEYS.PINNED_BY_SPACE]: state.pinnedBySpace,
          [STORAGE_KEYS.SPACE_THEMES]: state.spaceThemes,
        });
        await saveWorkspacesList(state.workspaces);
      } catch (err) {
        state.importStatus = `Import failed: ${err.message}`;
      }
      render();
    },
    onDeleteSpace: async (spaceId) => {
      if (!spaceId || spaceId === DEFAULT_SPACE_ID) {
        return;
      }
      state.customSpaces = state.customSpaces.filter((ws) => ws.id !== spaceId);
      state.workspaces = state.workspaces.filter((ws) => ws.id !== spaceId);
      state.activeSpaceId = DEFAULT_SPACE_ID;
      await saveState({ [STORAGE_KEYS.CUSTOM_SPACES]: state.customSpaces });
      await saveWorkspacesList(state.workspaces);
      render();
      await switchWorkspace(state.windowId, DEFAULT_SPACE_ID, state.tabs, state.activityMap);
    },
  };

  return actions;
}
