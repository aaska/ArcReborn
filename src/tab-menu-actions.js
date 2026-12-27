import { STORAGE_KEYS } from './constants.js';
import {
  activateTab,
  applyTabExtDataUpdates,
  createTabInSpace,
  duplicateTab,
  saveState,
  setTabMuted,
  updateTabUrl,
} from './adapters/vivaldi-adapter.js';
import { isArchivableTab } from './core/archive-manager.js';
import { parseEditableUrl } from './core/command-search.js';
import {
  createFolderNode,
  createPinnedItemNode,
  findNodeById,
  insertNode,
  renameNode,
  updateNodeUrl,
} from './core/sidebar-model.js';
import {
  buildTileUpdates,
  buildUntileUpdates,
  parseTabTiling,
} from './core/tiling-model.js';
import { parseTabWorkspaceId } from './core/workspace-model.js';
import { showTextModal } from './ui/inline-modal.js';

export function createTabMenuActions({
  state,
  getPinnedTree,
  setPinnedTree,
  render,
  refreshTabs,
  archiveTabs,
}) {
  async function resolveLiveTabFromPayload(payload) {
    if (payload?.kind === 'tab' && typeof payload.tabId === 'number') {
      return state.tabs.find((t) => t.id === payload.tabId) || null;
    }
    let item = null;
    if (payload?.kind === 'pinned-node' && payload.nodeId) {
      item = findNodeById(getPinnedTree(), payload.nodeId);
    } else if (payload?.kind === 'favorite' && payload.itemId) {
      item = state.favorites.find((f) => f.id === payload.itemId) || null;
    }
    if (!item || item.type === 'folder' || !item.url) {
      return null;
    }
    const existingId = state.bindings[item.id];
    const live = state.tabs.find((t) => t.id === existingId);
    if (live) {
      return live;
    }
    const created = await createTabInSpace(state.windowId, item.url, state.activeSpaceId);
    if (typeof created?.id === 'number') {
      state.bindings = { ...state.bindings, [item.id]: created.id };
      return created;
    }
    return null;
  }

  async function promptEditableUrl(initialUrl) {
    const raw = await showTextModal({
      title: 'Edit URL',
      initialValue: initialUrl || '',
      placeholder: 'https://...',
      confirmLabel: 'Save',
    });
    return parseEditableUrl(raw);
  }

  function hasSameOrigin(a, b) {
    try {
      return new URL(a).origin === new URL(b).origin;
    } catch {
      return false;
    }
  }

  return {
    onOpenAsSplit: async (payload, side = 'right') => {
      const active = state.tabs.find(
        (t) => t.active && parseTabWorkspaceId(t) === state.activeSpaceId
      );
      const target = await resolveLiveTabFromPayload(payload);
      if (!active || !target || active.id === target.id) {
        return;
      }
      const pair = side === 'left' ? [target, active] : [active, target];
      await applyTabExtDataUpdates(buildTileUpdates(pair));
      await activateTab(target.id);
      await activateTab(active.id);
      await refreshTabs();
    },
    onUntileGroupByTab: async (tabId) => {
      const tab = state.tabs.find((t) => t.id === tabId);
      const tiling = parseTabTiling(tab);
      if (!tiling) return;
      const members = state.tabs.filter((t) => parseTabTiling(t)?.id === tiling.id);
      await applyTabExtDataUpdates(buildUntileUpdates(members));
      await refreshTabs();
    },
    onDuplicateTab: async ({ tabId, url }) => {
      if (typeof tabId === 'number') {
        await duplicateTab(tabId);
      } else if (url) {
        await createTabInSpace(state.windowId, url, state.activeSpaceId);
      }
      await refreshTabs();
    },
    onAddFavoriteFromItem: async (item) => {
      if (!item?.url) return;
      const node = createPinnedItemNode(item.title, item.url, item.favicon || '');
      state.favorites = [...state.favorites, node];
      await saveState({ [STORAGE_KEYS.FAVORITES]: state.favorites });
      render();
    },
    onDeleteFavorite: async (favId) => {
      state.favorites = state.favorites.filter((item) => item.id !== favId);
      await saveState({ [STORAGE_KEYS.FAVORITES]: state.favorites });
      render();
    },
    onToggleMuteTab: async (tabId) => {
      const tab = state.tabs.find((t) => t.id === tabId);
      if (!tab) return;
      await setTabMuted(tabId, !tab?.mutedInfo?.muted);
      await refreshTabs();
    },
    onRenamePinnedNode: async (node) => {
      const name = await showTextModal({
        title: 'Rename',
        initialValue: node.title || '',
        placeholder: 'New name',
        confirmLabel: 'Rename',
      });
      if (!name) return;
      await setPinnedTree(renameNode(getPinnedTree(), node.id, name));
      render();
    },
    onEditTabUrl: async (tab) => {
      if (typeof tab?.id !== 'number') return;
      const nextUrl = await promptEditableUrl(tab.url);
      if (!nextUrl || nextUrl === tab.url) return;
      await updateTabUrl(tab.id, nextUrl);
      await refreshTabs();
    },
    onEditPinnedUrl: async (item) => {
      if (!item?.id) return;
      const nextUrl = await promptEditableUrl(item.url);
      if (!nextUrl || nextUrl === item.url) return;
      await setPinnedTree(updateNodeUrl(getPinnedTree(), item.id, nextUrl));
      const liveTabId = item.liveTab?.id ?? state.bindings[item.id];
      if (typeof liveTabId === 'number') {
        await updateTabUrl(liveTabId, nextUrl);
        await refreshTabs();
        return;
      }
      render();
    },
    onEditFavoriteUrl: async (fav) => {
      if (!fav?.id) return;
      const nextUrl = await promptEditableUrl(fav.url);
      if (!nextUrl || nextUrl === fav.url) return;
      state.favorites = state.favorites.map((entry) => {
        if (entry.id !== fav.id) return entry;
        const keepIcon = hasSameOrigin(entry.url, nextUrl);
        return { ...entry, url: nextUrl, favicon: keepIcon ? entry.favicon || '' : '' };
      });
      await saveState({ [STORAGE_KEYS.FAVORITES]: state.favorites });
      const liveTabId = fav.liveTab?.id ?? state.bindings[fav.id];
      if (typeof liveTabId === 'number') {
        await updateTabUrl(liveTabId, nextUrl);
        await refreshTabs();
        return;
      }
      render();
    },
    onCreateSubfolder: async (parentFolderId) => {
      const name = await showTextModal({
        title: 'New Subfolder',
        initialValue: '',
        placeholder: 'Folder name',
        confirmLabel: 'Create',
      });
      if (!name) return;
      await setPinnedTree(insertNode(getPinnedTree(), parentFolderId, createFolderNode(name)));
      render();
    },
    onCloseOtherTabs: (keepTabId) => {
      const boundIds = new Set(Object.values(state.bindings));
      const targets = state.tabs.filter(
        (tab) =>
          tab.id !== keepTabId &&
          parseTabWorkspaceId(tab) === state.activeSpaceId &&
          isArchivableTab(tab, boundIds)
      );
      archiveTabs(targets);
    },
    onCloseTabsBelow: (anchorTabId) => {
      const boundIds = new Set(Object.values(state.bindings));
      const spaceTabs = state.tabs.filter(
        (tab) => parseTabWorkspaceId(tab) === state.activeSpaceId && !boundIds.has(tab.id)
      );
      const anchorIdx = spaceTabs.findIndex((tab) => tab.id === anchorTabId);
      if (anchorIdx === -1) return;
      const targets = spaceTabs
        .slice(anchorIdx + 1)
        .filter((tab) => isArchivableTab(tab, boundIds));
      archiveTabs(targets);
    },
  };
}
