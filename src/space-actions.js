import { DEFAULT_SPACE_ID, STORAGE_KEYS } from './constants.js';
import { exportJsonFile } from './adapters/extensions-adapter.js';
import {
  activateTab,
  applyTabExtDataUpdates,
  createTabInSpace,
  moveTabToSpace,
  notifyActiveWorkspace,
  saveState,
  saveWorkspacesList,
  switchWorkspace,
} from './adapters/vivaldi-adapter.js';
import {
  mergeImportIntoState,
  parseImportPayload,
} from './core/import-parser.js';
import {
  captureSpaceLayout,
  exportAllSpacesBundle,
  exportSpaceBundle,
} from './core/layout-snapshot.js';
import {
  findNodeById,
  flattenPinnedItems,
  insertNode,
  removeNodeById,
} from './core/sidebar-model.js';
import { buildTileUpdates } from './core/tiling-model.js';
import {
  applyWorkspaceMetadata,
  normalizeWorkspaces,
  parseTabWorkspaceId,
  reorderWorkspaces,
} from './core/workspace-model.js';
import { showTextModal } from './ui/inline-modal.js';

export function createSpaceActions({ state, getPinnedTree, render, refreshTabs, openSpaceManager }) {
  const saveMeta = () => saveState({ [STORAGE_KEYS.SPACE_META]: state.spaceMeta });

  function applyOverride(spaceId, patch) {
    const prev = state.spaceMeta.overrides[spaceId] || {};
    state.spaceMeta = {
      ...state.spaceMeta,
      overrides: { ...state.spaceMeta.overrides, [spaceId]: { ...prev, ...patch } },
    };
  }

  const spaceActions = {
    onOpenSpaceManager: () => openSpaceManager?.(),
    onSwitchSpace: async (spaceId) => {
      state.activeSpaceId = spaceId;
      render();
      await switchWorkspace(state.windowId, spaceId, state.tabs, state.activityMap);
    },
    onMoveTabToSpace: async (tabId, targetSpaceId) => {
      const tab = state.tabs.find((item) => item.id === tabId);
      if (!tab || !targetSpaceId || parseTabWorkspaceId(tab) === targetSpaceId) return;
      const sourceSpaceId = parseTabWorkspaceId(tab);
      const sibling = tab.active
        ? state.tabs.find((i) => i.id !== tabId && parseTabWorkspaceId(i) === sourceSpaceId)
        : null;
      await moveTabToSpace([tabId], targetSpaceId);
      if (tab.active && sibling) await activateTab(sibling.id);
      else if (tab.active) {
        state.activeSpaceId = targetSpaceId;
        await notifyActiveWorkspace(state.windowId, targetSpaceId);
      }
      await refreshTabs();
    },
    onMovePinnedToSpace: async (nodeId, targetSpaceId) => {
      const sourceSpaceId = state.activeSpaceId;
      if (!nodeId || !targetSpaceId || targetSpaceId === sourceSpaceId) return;
      const sourceTree = getPinnedTree(sourceSpaceId);
      const node = findNodeById(sourceTree, nodeId);
      if (!node) return;
      state.pinnedBySpace = {
        ...state.pinnedBySpace,
        [sourceSpaceId]: removeNodeById(sourceTree, nodeId),
        [targetSpaceId]: insertNode(getPinnedTree(targetSpaceId), null, node),
      };
      await saveState({ [STORAGE_KEYS.PINNED_BY_SPACE]: state.pinnedBySpace });
      const items = node.type === 'folder' ? flattenPinnedItems(node.children) : [node];
      const liveIds = items.map((i) => state.bindings[i.id]).filter((id) => typeof id === 'number');
      if (liveIds.length > 0) await moveTabToSpace(liveIds, targetSpaceId);
      await refreshTabs();
    },
    onCreateSpace: async (rawName, rawIcon = '') => {
      const name = String(rawName || '').trim();
      if (!name) return;
      const icon = String(rawIcon || '').trim() || name[0].toUpperCase();
      const newSpace = { id: String(Date.now()), name, icon, iconType: 'text', svgMarkup: '', isDefault: false };
      state.customSpaces = [...state.customSpaces, newSpace];
      state.workspaces = applyWorkspaceMetadata(normalizeWorkspaces(state.workspaces, state.customSpaces), state.spaceMeta);
      state.activeSpaceId = newSpace.id;
      await saveState({ [STORAGE_KEYS.CUSTOM_SPACES]: state.customSpaces });
      await saveWorkspacesList(state.workspaces);
      render();
      await switchWorkspace(state.windowId, newSpace.id, state.tabs, state.activityMap);
    },
    onPromptRenameSpace: async (ws) => {
      const nextName = await showTextModal({ title: 'Rename Space', initialValue: ws.name, placeholder: 'Space name', confirmLabel: 'Rename' });
      if (nextName) await spaceActions.onRenameSpace(ws.id, nextName);
    },
    onRenameSpace: async (spaceId, rawName) => {
      const name = String(rawName || '').trim();
      if (!spaceId || spaceId === DEFAULT_SPACE_ID || !name) return;
      applyOverride(spaceId, { name });
      const patch = (ws) => (ws.id === spaceId ? { ...ws, name } : ws);
      state.customSpaces = state.customSpaces.map(patch);
      state.workspaces = state.workspaces.map(patch);
      await saveMeta();
      await saveState({ [STORAGE_KEYS.CUSTOM_SPACES]: state.customSpaces });
      await saveWorkspacesList(state.workspaces);
      render();
    },
    onUpdateSpaceIcon: async (spaceId, rawIcon) => {
      const icon = String(rawIcon || '').trim();
      if (!spaceId || !icon) return;
      const iconPatch = { icon, iconType: 'text', svgMarkup: '' };
      applyOverride(spaceId, iconPatch);
      const patch = (ws) => (ws.id === spaceId ? { ...ws, ...iconPatch } : ws);
      state.customSpaces = state.customSpaces.map(patch);
      state.workspaces = state.workspaces.map(patch);
      await saveMeta();
      await saveState({ [STORAGE_KEYS.CUSTOM_SPACES]: state.customSpaces });
      await saveWorkspacesList(state.workspaces);
      render();
    },
    onMoveSpace: async (spaceId, delta) => {
      const next = reorderWorkspaces(state.workspaces, spaceId, delta);
      if (next === state.workspaces) return;
      state.workspaces = next;
      state.spaceMeta = {
        ...state.spaceMeta,
        order: next.filter((ws) => !ws.isDefault && ws.id !== DEFAULT_SPACE_ID).map((ws) => ws.id),
      };
      await saveMeta();
      await saveWorkspacesList(state.workspaces);
      render();
    },
    onSaveSpaceLayout: async (spaceId = state.activeSpaceId) => {
      const space = state.workspaces.find((ws) => ws.id === spaceId) || { id: spaceId, name: 'Space', icon: '✦' };
      const name = await showTextModal({
        title: 'Save Space Layout',
        initialValue: `${space.name} Layout`,
        placeholder: 'Layout name',
        confirmLabel: 'Save',
      });
      if (!name) return;
      const boundIds = new Set(Object.values(state.bindings));
      const todayTabs = state.tabs.filter((t) => parseTabWorkspaceId(t) === spaceId && !boundIds.has(t.id));
      const snapshot = captureSpaceLayout({
        space,
        pinnedTree: getPinnedTree(spaceId),
        todayTabs,
        themeId: state.spaceThemes[spaceId] || null,
        name,
      });
      state.spaceSnapshots = [snapshot, ...(state.spaceSnapshots || [])].slice(0, 30);
      await saveState({ [STORAGE_KEYS.SPACE_SNAPSHOTS]: state.spaceSnapshots });
      state.importStatus = `Saved layout "${snapshot.name}"`;
      render();
    },
    onRestoreSpaceLayout: async (snapshotId) => {
      const snap = (state.spaceSnapshots || []).find((s) => s.id === snapshotId);
      if (!snap) return;
      const targetId = state.workspaces.some((w) => w.id === snap.spaceId) ? snap.spaceId : state.activeSpaceId;
      state.pinnedBySpace = { ...state.pinnedBySpace, [targetId]: snap.pinnedTree || [] };
      if (snap.themeId) state.spaceThemes = { ...state.spaceThemes, [targetId]: snap.themeId };
      state.activeSpaceId = targetId;
      await saveState({ [STORAGE_KEYS.PINNED_BY_SPACE]: state.pinnedBySpace, [STORAGE_KEYS.SPACE_THEMES]: state.spaceThemes });
      const grouped = new Map();
      for (const savedTab of snap.openTabs || []) {
        const created = await createTabInSpace(state.windowId, savedTab.url, targetId);
        if (created && savedTab.tileGroupId) {
          const list = grouped.get(savedTab.tileGroupId) || [];
          list.push({ tab: created, index: savedTab.tileIndex || 0 });
          grouped.set(savedTab.tileGroupId, list);
        }
      }
      for (const group of grouped.values()) {
        if (group.length < 2) continue;
        const sorted = group.sort((a, b) => a.index - b.index).map((e) => e.tab);
        await applyTabExtDataUpdates(buildTileUpdates(sorted));
      }
      await refreshTabs();
    },
    onDeleteSpaceLayout: async (snapshotId) => {
      state.spaceSnapshots = (state.spaceSnapshots || []).filter((s) => s.id !== snapshotId);
      await saveState({ [STORAGE_KEYS.SPACE_SNAPSHOTS]: state.spaceSnapshots });
      render();
    },
    onExportSpaceLayout: async (spaceId = state.activeSpaceId) => {
      const space = state.workspaces.find((ws) => ws.id === spaceId) || { id: spaceId, name: 'Space', icon: '✦' };
      const bundle = exportSpaceBundle({ space, pinnedTree: getPinnedTree(spaceId), favorites: state.favorites, themeId: state.spaceThemes[spaceId] || null });
      const slug = space.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'space';
      const result = await exportJsonFile(`${slug}-layout.json`, bundle);
      state.importStatus = result.message;
      render();
    },
    onExportAllSpaces: async () => {
      const bundle = exportAllSpacesBundle({
        workspaces: state.workspaces,
        pinnedBySpace: state.pinnedBySpace,
        favorites: state.favorites,
        spaceThemes: state.spaceThemes,
      });
      const result = await exportJsonFile('arcreborn-spaces.json', bundle);
      state.importStatus = result.message;
      render();
    },
    onImportSpaces: async (rawText) => {
      try {
        const merged = mergeImportIntoState({
          bundle: parseImportPayload(rawText),
          existingWorkspaces: state.workspaces,
          existingCustomSpaces: state.customSpaces,
          existingFavorites: state.favorites,
          existingPinnedBySpace: state.pinnedBySpace,
          existingSpaceThemes: state.spaceThemes,
        });
        Object.assign(state, {
          customSpaces: merged.customSpaces,
          workspaces: applyWorkspaceMetadata(merged.workspaces, state.spaceMeta),
          favorites: merged.favorites,
          pinnedBySpace: merged.pinnedBySpace,
          spaceThemes: merged.spaceThemes,
          importStatus: `Done: +${merged.summary.spacesAdded} spaces (${merged.summary.spacesMerged} merged), +${merged.summary.favoritesAdded} favorites, +${merged.summary.itemsAdded} pins`,
        });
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
      if (!spaceId || spaceId === DEFAULT_SPACE_ID) return;
      const orphans = state.tabs.filter((t) => parseTabWorkspaceId(t) === spaceId).map((t) => t.id);
      if (orphans.length > 0) await moveTabToSpace(orphans, DEFAULT_SPACE_ID);
      state.customSpaces = state.customSpaces.filter((ws) => ws.id !== spaceId);
      state.workspaces = state.workspaces.filter((ws) => ws.id !== spaceId);
      const nextOverrides = { ...state.spaceMeta.overrides };
      delete nextOverrides[spaceId];
      state.spaceMeta = { order: state.spaceMeta.order.filter((id) => id !== spaceId), overrides: nextOverrides };
      if (state.activeSpaceId === spaceId) state.activeSpaceId = DEFAULT_SPACE_ID;
      await saveMeta();
      await saveState({ [STORAGE_KEYS.CUSTOM_SPACES]: state.customSpaces });
      await saveWorkspacesList(state.workspaces);
      await refreshTabs();
    },
  };
  return spaceActions;
}
