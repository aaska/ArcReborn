import { parseTabTiling } from './tiling-model.js';

function cloneTree(nodes) {
  if (!Array.isArray(nodes)) {
    return [];
  }
  return nodes.map((node) => {
    if (node.type === 'folder') {
      return {
        id: node.id,
        type: 'folder',
        title: node.title,
        collapsed: Boolean(node.collapsed),
        children: cloneTree(node.children),
      };
    }
    return {
      id: node.id,
      type: 'item',
      title: node.title,
      url: node.url,
      favicon: node.favicon || '',
    };
  });
}

function countTree(nodes) {
  let folders = 0;
  let pins = 0;
  for (const node of Array.isArray(nodes) ? nodes : []) {
    if (node.type === 'folder') {
      const sub = countTree(node.children);
      folders += 1 + sub.folders;
      pins += sub.pins;
    } else if (node.type === 'item') {
      pins += 1;
    }
  }
  return { folders, pins };
}

export function captureSpaceLayout({
  space,
  pinnedTree = [],
  todayTabs = [],
  themeId = null,
  name = '',
  savedAt = Date.now(),
}) {
  const spaceName = space?.name || 'Space';
  const openTabs = (Array.isArray(todayTabs) ? todayTabs : [])
    .filter((tab) => typeof tab?.url === 'string' && tab.url.trim())
    .map((tab) => {
      const tiling = parseTabTiling(tab);
      return {
        title: tab.title || tab.url,
        url: tab.url.trim(),
        tileGroupId: tiling?.id || null,
        tileIndex: tiling?.index ?? 0,
        tileLayout: tiling?.layout || null,
      };
    });

  return {
    id: `snap_${savedAt}_${Math.random().toString(36).slice(2, 7)}`,
    name: String(name || '').trim() || `${spaceName} Layout`,
    spaceId: space?.id || 'default',
    spaceName,
    spaceIcon: space?.icon || '✦',
    themeId: themeId || null,
    savedAt,
    pinnedTree: cloneTree(pinnedTree),
    openTabs,
  };
}

export function exportSpaceBundle({
  space,
  pinnedTree = [],
  favorites = [],
  themeId = null,
}) {
  return {
    version: 1,
    source: 'arcreborn-export',
    favorites: Array.isArray(favorites)
      ? favorites.map((item) => ({
          title: item.title || item.url,
          url: item.url,
          favicon: item.favicon || '',
        }))
      : [],
    spaces: [
      {
        name: space?.name || 'Space',
        icon: space?.icon || '✦',
        themeId: themeId || null,
        pinnedTree: cloneTree(pinnedTree),
      },
    ],
  };
}

export function exportAllSpacesBundle({
  workspaces = [],
  pinnedBySpace = {},
  favorites = [],
  spaceThemes = {},
}) {
  const spaces = [];
  for (const ws of Array.isArray(workspaces) ? workspaces : []) {
    if (!ws?.id) continue;
    const pinnedTree = cloneTree(pinnedBySpace?.[ws.id]);
    const isDefault = ws.isDefault || ws.id === 'default';
    if (isDefault && pinnedTree.length === 0) continue;
    spaces.push({
      name: ws.name || 'Space',
      icon: ws.icon || '✦',
      themeId: spaceThemes?.[ws.id] || null,
      pinnedTree,
    });
  }
  return {
    version: 1,
    source: 'arcreborn-export',
    favorites: Array.isArray(favorites)
      ? favorites.map((item) => ({
          title: item.title || item.url,
          url: item.url,
          favicon: item.favicon || '',
        }))
      : [],
    spaces,
  };
}

export function countSnapshotStats(snapshot) {
  const treeStats = countTree(snapshot?.pinnedTree);
  return {
    folders: treeStats.folders,
    pins: treeStats.pins,
    openTabs: Array.isArray(snapshot?.openTabs) ? snapshot.openTabs.length : 0,
  };
}
