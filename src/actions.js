import { STORAGE_KEYS } from './constants.js';
import { triggerExtensionAction } from './adapters/extensions-adapter.js';
import {
  activateTab,
  applyTabExtDataUpdates,
  closeTabs,
  createTabInSpace,
  goBackTab,
  goForwardTab,
  moveTabToIndex,
  reloadTab,
  saveState,
} from './adapters/vivaldi-adapter.js';
import { isArchivableTab } from './core/archive-manager.js';
import {
  computeChromeTabMoveIndex,
  insertNodeRelative,
  reorderArrayById,
  reorderPinnedNode,
} from './core/reorder-model.js';
import {
  createFolderNode,
  createPinnedItemNode,
  insertNode,
  moveNodeToFolder,
  removeNodeById,
  renameNode,
  toggleFolderCollapsed,
} from './core/sidebar-model.js';
import {
  buildTileUpdates,
  buildUntileUpdates,
  parseTabTiling,
} from './core/tiling-model.js';
import {
  clampSidebarWidth,
  parseTabWorkspaceId,
} from './core/workspace-model.js';
import { createSpaceActions } from './space-actions.js';
import { createTabMenuActions } from './tab-menu-actions.js';
import { showExtensionPopup } from './ui/extension-popup.js';
import { showTextModal } from './ui/inline-modal.js';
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
  openSpaceManager,
}) {
  const openingItems = new Set();

  function persistSidebarState() {
    return saveState({
      [STORAGE_KEYS.SIDEBAR_STATE]: { collapsed: state.collapsed, width: state.sidebarWidth },
    });
  }

  async function openOrFocusItem(item, spaceId) {
    const boundId = state.bindings[item.id];
    const liveTab = item.liveTab || state.tabs.find((tab) => tab.id === boundId);
    if (liveTab) {
      await activateTab(liveTab.id);
      return;
    }
    if (openingItems.has(item.id)) return;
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
    onTriggerExtension: async (ext, anchorRect) => {
      const result = await triggerExtensionAction(ext, state.windowId);
      if (result.ok && result.popupUrl) {
        showExtensionPopup({
          extensionId: result.extensionId || ext.id,
          popupUrl: result.popupUrl,
          windowId: state.windowId,
          anchorRect,
        });
        return;
      }
      if (!result.ok && result.url) {
        createTabInSpace(state.windowId, result.url, state.activeSpaceId);
      }
    },
    onOpenExtensionOptions: (ext) => {
      const url = ext?.optionsUrl || `vivaldi://extensions/?id=${encodeURIComponent(ext?.id || '')}`;
      createTabInSpace(state.windowId, url, state.activeSpaceId);
    },
    onOpenExtensionsPage: () => createTabInSpace(state.windowId, 'vivaldi://extensions', state.activeSpaceId),
    onReloadUi: (softRestart = false) => {
      if (softRestart) createTabInSpace(state.windowId, 'vivaldi://restart', state.activeSpaceId);
      else globalThis.window?.location?.reload?.();
    },
    getSidebarWidth: () => state.sidebarWidth,
    onOpenCommandBar: (initial = '') => openCommandBar(initial),
    onCopyUrl: (url) => navigator.clipboard?.writeText(url).catch(() => {}),
    onGoBack: () => {
      const id = state.tabs.find((t) => t.active)?.id;
      return id === undefined ? Promise.resolve(false) : goBackTab(id);
    },
    onGoForward: () => {
      const id = state.tabs.find((t) => t.active)?.id;
      return id === undefined ? Promise.resolve(false) : goForwardTab(id);
    },
    onReloadTab: (bypassCache = false) => {
      const id = state.tabs.find((t) => t.active)?.id;
      return id === undefined ? Promise.resolve(false) : reloadTab(id, bypassCache);
    },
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
    onReorderFavorite: async (draggedId, targetId, position) => {
      const next = reorderArrayById(state.favorites, draggedId, targetId, position);
      if (next === state.favorites) return;
      state.favorites = next;
      await saveState({ [STORAGE_KEYS.FAVORITES]: state.favorites });
      render();
    },
    onTileWithActive: async (tabId) => {
      const active = state.tabs.find(
        (item) => item.active && item.id !== tabId && parseTabWorkspaceId(item) === state.activeSpaceId
      );
      if (!active) return;
      await actions.onTileTabs(tabId, active.id);
    },
    onTileTabs: async (draggedTabId, targetTabId) => {
      if (draggedTabId === targetTabId) return;
      const dragged = state.tabs.find((item) => item.id === draggedTabId);
      const target = state.tabs.find((item) => item.id === targetTabId);
      if (!dragged || !target) return;
      const existingTile = parseTabTiling(target);
      const groupTabs = existingTile
        ? state.tabs.filter((item) => parseTabTiling(item)?.id === existingTile.id)
        : [target];
      const nextTabs = groupTabs.some((t) => t.id === dragged.id)
        ? groupTabs
        : [...groupTabs, dragged];
      await applyTabExtDataUpdates(buildTileUpdates(nextTabs, existingTile?.id));
      await activateTab(dragged.id);
      await activateTab(target.id);
      await refreshTabs();
    },
    onUntileTabs: async (tabIds) => {
      const idSet = new Set(tabIds);
      const targets = state.tabs.filter((item) => idSet.has(item.id));
      await applyTabExtDataUpdates(buildUntileUpdates(targets));
      await refreshTabs();
    },
    onReorderTab: async (draggedTabId, targetTabId, position) => {
      const dragged = state.tabs.find((item) => item.id === draggedTabId);
      const target = state.tabs.find((item) => item.id === targetTabId);
      if (!dragged || !target) return;
      const draggedTile = parseTabTiling(dragged);
      const targetTile = parseTabTiling(target);
      if (draggedTile && draggedTile.id !== targetTile?.id) {
        const siblings = state.tabs.filter((t) => parseTabTiling(t)?.id === draggedTile.id);
        const untileList = siblings.length <= 2 ? siblings : [dragged];
        await applyTabExtDataUpdates(buildUntileUpdates(untileList));
      }
      const nextIndex = computeChromeTabMoveIndex(dragged.index, target.index, position);
      if (nextIndex !== null) await moveTabToIndex(draggedTabId, nextIndex);
      await refreshTabs();
    },
    onReorderPinned: async (payload, targetId, position) => {
      if (payload?.kind === 'pinned-node' && payload.nodeId) {
        await setPinnedTree(reorderPinnedNode(getPinnedTree(), payload.nodeId, targetId, position));
        render();
      } else if (payload?.kind === 'tab' && payload.tabId !== undefined) {
        const tab = state.tabs.find((item) => item.id === payload.tabId);
        if (!tab?.url) return;
        const node = createPinnedItemNode(tab.title, tab.url, tab.favIconUrl);
        state.bindings = { ...state.bindings, [node.id]: tab.id };
        const nextTree = position === 'inside'
          ? insertNode(getPinnedTree(), targetId, node)
          : insertNodeRelative(getPinnedTree(), targetId, node, position);
        await setPinnedTree(nextTree);
        render();
      }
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
      const name = await showTextModal({
        title: 'New Folder',
        initialValue: '',
        placeholder: 'Folder name',
        confirmLabel: 'Create',
      });
      if (!name) return;
      await setPinnedTree(insertNode(getPinnedTree(), null, createFolderNode(name)));
      render();
    },
    onRenameFolder: async (folder) => {
      const name = await showTextModal({
        title: 'Rename Folder',
        initialValue: folder.title,
        placeholder: 'Folder name',
        confirmLabel: 'Rename',
      });
      if (!name) return;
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
      if (payload?.kind === 'tab') await actions.onPinTab(payload.tabId, folderId);
      else if (payload?.kind === 'pinned-node') {
        await setPinnedTree(moveNodeToFolder(getPinnedTree(), payload.nodeId, folderId));
        render();
      }
    },
    onClearToday: () => {
      const boundIds = new Set(Object.values(state.bindings));
      archiveTabs(
        state.tabs.filter(
          (tab) => parseTabWorkspaceId(tab) === state.activeSpaceId && isArchivableTab(tab, boundIds)
        )
      );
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
    ...createSpaceActions({ state, getPinnedTree, render, refreshTabs, openSpaceManager }),
    ...createTabMenuActions({ state, getPinnedTree, setPinnedTree, render, refreshTabs, archiveTabs }),
  };

  return actions;
}
