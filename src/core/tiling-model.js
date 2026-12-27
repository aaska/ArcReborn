import { serializeVivExtData } from './workspace-model.js';

function parseExtObject(raw) {
  if (!raw) return {};
  if (typeof raw === 'object') return { ...raw };
  if (typeof raw !== 'string') return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function parseTabTiling(tab) {
  const ext = parseExtObject(tab?.vivExtData);
  const tiling = ext.tiling;
  if (!tiling || typeof tiling !== 'object' || typeof tiling.id !== 'string' || !tiling.id) {
    return null;
  }
  return {
    id: tiling.id,
    layout: typeof tiling.layout === 'string' ? tiling.layout : 'row',
    type: typeof tiling.type === 'string' ? tiling.type : 'selection',
    index: typeof tiling.index === 'number' && Number.isFinite(tiling.index) ? tiling.index : 0,
  };
}

function indexTileGroups(allSpaceTabs) {
  const byTileId = new Map();
  for (const tab of Array.isArray(allSpaceTabs) ? allSpaceTabs : []) {
    const tiling = parseTabTiling(tab);
    if (!tiling) continue;
    const list = byTileId.get(tiling.id) || [];
    list.push({ tab, index: tiling.index });
    byTileId.set(tiling.id, list);
  }
  return byTileId;
}

export function collectVisiblePinnedMap(pinnedTreeWithState, map = new Map()) {
  if (!Array.isArray(pinnedTreeWithState)) {
    return map;
  }
  for (const node of pinnedTreeWithState) {
    if (!node) continue;
    if (node.type === 'folder') {
      if (!node.collapsed) {
        collectVisiblePinnedMap(node.children, map);
      }
      continue;
    }
    if (node.type === 'item' && typeof node.liveTab?.id === 'number') {
      map.set(node.liveTab.id, node);
    }
  }
  return map;
}

export function buildSpaceTileState(allSpaceTabs, pinnedTreeWithState) {
  const byTileId = indexTileGroups(allSpaceTabs);
  const tileGroupsById = new Map();
  const pinnedItemByTabId = collectVisiblePinnedMap(pinnedTreeWithState);
  const pinnedOwnedTileIds = new Set();

  for (const [tileId, group] of byTileId.entries()) {
    if (group.length < 2) continue;
    const sortedTabs = [...group].sort((a, b) => a.index - b.index).map((e) => e.tab);
    tileGroupsById.set(tileId, sortedTabs);
    if (sortedTabs.some((tab) => pinnedItemByTabId.has(tab.id))) {
      pinnedOwnedTileIds.add(tileId);
    }
  }
  return { tileGroupsById, pinnedOwnedTileIds, pinnedItemByTabId };
}

export function groupTodayEntries(
  todayTabs,
  allSpaceTabs = todayTabs,
  pinnedOwnedTileIds = new Set()
) {
  const safeToday = Array.isArray(todayTabs) ? todayTabs : [];
  const safeAll = Array.isArray(allSpaceTabs) && allSpaceTabs.length > 0 ? allSpaceTabs : safeToday;
  const byTileId = indexTileGroups(safeAll);
  const todayIds = new Set(safeToday.map((t) => t.id));
  const emittedTiles = new Set();
  const entries = [];

  for (const [tileId, group] of byTileId.entries()) {
    if (group.length < 2 || pinnedOwnedTileIds.has(tileId)) continue;
    if (group.some((entry) => todayIds.has(entry.tab.id))) continue;
    emittedTiles.add(tileId);
    const sortedTabs = [...group].sort((a, b) => a.index - b.index).map((e) => e.tab);
    entries.push({ kind: 'tile-group', tileId, tabs: sortedTabs });
  }

  for (const tab of safeToday) {
    const tiling = parseTabTiling(tab);
    const group = tiling ? byTileId.get(tiling.id) || [] : [];
    if (!tiling || group.length < 2) {
      entries.push({ kind: 'single', tab });
      continue;
    }
    if (pinnedOwnedTileIds.has(tiling.id) || emittedTiles.has(tiling.id)) {
      continue;
    }
    emittedTiles.add(tiling.id);
    const sortedTabs = [...group].sort((a, b) => a.index - b.index).map((e) => e.tab);
    entries.push({ kind: 'tile-group', tileId: tiling.id, tabs: sortedTabs });
  }
  return entries;
}

function generateTileId() {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `tile_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function buildTileUpdates(tabsToTile, existingTileId = '') {
  if (!Array.isArray(tabsToTile) || tabsToTile.length < 2) return [];
  const tileId = existingTileId || generateTileId();
  const layout = tabsToTile.length < 4 ? 'row' : 'grid';
  return tabsToTile.map((tab, index) => ({
    tabId: tab.id,
    vivExtData: serializeVivExtData(tab.vivExtData, {
      tiling: { layout, type: 'selection', id: tileId, index },
    }),
  }));
}

export function stripTilingFromVivExtData(existingRaw) {
  const obj = parseExtObject(existingRaw);
  obj.tiling = null;
  return JSON.stringify(obj);
}

export function buildUntileUpdates(tabsToUntile) {
  if (!Array.isArray(tabsToUntile)) return [];
  return tabsToUntile
    .filter((tab) => tab && typeof tab.id === 'number')
    .map((tab) => ({ tabId: tab.id, vivExtData: stripTilingFromVivExtData(tab.vivExtData) }));
}
