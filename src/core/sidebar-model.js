import { parseTabWorkspaceId } from './workspace-model.js';

let fallbackCounter = 0;

function generateId(prefix) {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return `${prefix}_${globalThis.crypto.randomUUID()}`;
  }
  fallbackCounter += 1;
  return `${prefix}_${Date.now()}_${fallbackCounter}`;
}

export function normalizeUrl(rawUrl) {
  if (typeof rawUrl !== 'string') {
    return '';
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return '';
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      parsed.hostname = parsed.hostname.replace(/^www\./i, '').toLowerCase();
    }
    parsed.hash = '';
    const href = parsed.toString();
    return href.endsWith('/') && parsed.pathname !== '/'
      ? href.slice(0, -1)
      : href.replace(/\/$/, parsed.pathname === '/' ? '' : '/');
  } catch {
    return trimmed.replace(/#.*$/, '').replace(/\/+$/, '');
  }
}

export function createFolderNode(title = 'New Folder') {
  return {
    id: generateId('fld'),
    type: 'folder',
    title: String(title || 'New Folder').trim() || 'New Folder',
    collapsed: false,
    children: [],
  };
}

export function createPinnedItemNode(title, url, favicon = '') {
  const safeUrl = typeof url === 'string' ? url.trim() : '';
  return {
    id: generateId('pin'),
    type: 'item',
    title: String(title || safeUrl || 'Untitled').trim(),
    url: safeUrl,
    favicon: typeof favicon === 'string' ? favicon : '',
  };
}

export function flattenPinnedItems(nodes) {
  if (!Array.isArray(nodes)) return [];
  const result = [];
  for (const node of nodes) {
    if (!node) continue;
    if (node.type === 'folder') result.push(...flattenPinnedItems(node.children));
    else if (node.type === 'item') result.push(node);
  }
  return result;
}

function collectBindableEntries(favorites, pinnedBySpaceOrTree) {
  const entries = (Array.isArray(favorites) ? favorites : []).map((item) => ({
    item,
    spaceId: null,
  }));
  if (Array.isArray(pinnedBySpaceOrTree)) {
    for (const item of flattenPinnedItems(pinnedBySpaceOrTree)) {
      entries.push({ item, spaceId: null });
    }
    return entries;
  }
  if (pinnedBySpaceOrTree && typeof pinnedBySpaceOrTree === 'object') {
    for (const [spaceId, tree] of Object.entries(pinnedBySpaceOrTree)) {
      for (const item of flattenPinnedItems(tree)) {
        entries.push({ item, spaceId });
      }
    }
  }
  return entries;
}

function bindByExistingTabId(entries, tabsById, usedTabIds, bindings) {
  const existing = bindings && typeof bindings === 'object' ? bindings : {};
  const result = {};
  for (const { item } of entries) {
    const tabId = existing[item.id];
    const tab = tabId !== undefined ? tabsById.get(tabId) : undefined;
    if (tab && !usedTabIds.has(tab.id)) {
      result[item.id] = tab.id;
      usedTabIds.add(tab.id);
    }
  }
  return result;
}

function matchesTabUrl(tab, targetUrl) {
  return normalizeUrl(tab.url) === targetUrl || normalizeUrl(tab.pendingUrl) === targetUrl;
}

export function reconcileBindings(tabs, favorites, pinnedBySpaceOrTree, existingBindings = {}) {
  const safeTabs = Array.isArray(tabs) ? tabs : [];
  const tabsById = new Map(safeTabs.map((tab) => [tab.id, tab]));
  const entries = collectBindableEntries(favorites, pinnedBySpaceOrTree);
  const usedTabIds = new Set();
  const nextBindings = bindByExistingTabId(entries, tabsById, usedTabIds, existingBindings);

  for (const { item, spaceId } of entries) {
    if (nextBindings[item.id] !== undefined) {
      continue;
    }
    const targetUrl = normalizeUrl(item.url);
    if (!targetUrl) {
      continue;
    }
    const match = safeTabs.find((tab) => {
      if (usedTabIds.has(tab.id)) return false;
      if (spaceId && parseTabWorkspaceId(tab) !== spaceId) return false;
      return matchesTabUrl(tab, targetUrl);
    });
    if (match) {
      nextBindings[item.id] = match.id;
      usedTabIds.add(match.id);
    }
  }
  return nextBindings;
}

function enrichTree(nodes, tabsById, bindings) {
  if (!Array.isArray(nodes)) return [];
  return nodes.map((node) => {
    if (node.type === 'folder') {
      return { ...node, children: enrichTree(node.children, tabsById, bindings) };
    }
    const liveTab = tabsById.get(bindings[node.id]) ?? null;
    return { ...node, liveTab, isActive: Boolean(liveTab?.active) };
  });
}

export function classifySpaceTabs({
  tabs = [],
  activeSpaceId,
  favorites = [],
  pinnedTree = [],
  bindings = {},
}) {
  const tabsById = new Map(tabs.map((tab) => [tab.id, tab]));
  const boundTabIds = new Set(Object.values(bindings));
  const favoriteEntries = favorites.map((item) => {
    const liveTab = tabsById.get(bindings[item.id]) ?? null;
    return {
      ...item,
      liveTab,
      isActive: Boolean(liveTab?.active),
    };
  });
  const pinnedTreeWithState = enrichTree(pinnedTree, tabsById, bindings);
  const todayTabs = tabs.filter(
    (tab) => parseTabWorkspaceId(tab) === activeSpaceId && !boundTabIds.has(tab.id)
  );
  return { favoriteEntries, pinnedTreeWithState, todayTabs, boundTabIds };
}

export function insertNode(tree, parentFolderId, newNode) {
  const safeTree = Array.isArray(tree) ? tree : [];
  if (!parentFolderId) return [...safeTree, newNode];
  return safeTree.map((node) => {
    if (node.type !== 'folder') return node;
    if (node.id === parentFolderId) {
      return { ...node, collapsed: false, children: [...(node.children || []), newNode] };
    }
    return { ...node, children: insertNode(node.children, parentFolderId, newNode) };
  });
}

export function removeNodeById(tree, nodeId) {
  if (!Array.isArray(tree)) return [];
  const result = [];
  for (const node of tree) {
    if (node.id === nodeId) continue;
    result.push(
      node.type === 'folder' ? { ...node, children: removeNodeById(node.children, nodeId) } : node
    );
  }
  return result;
}

export function findNodeById(tree, nodeId) {
  if (!Array.isArray(tree)) return null;
  for (const node of tree) {
    if (node.id === nodeId) return node;
    if (node.type === 'folder') {
      const found = findNodeById(node.children, nodeId);
      if (found) return found;
    }
  }
  return null;
}

function mapNodeById(tree, nodeId, updater) {
  if (!Array.isArray(tree)) return [];
  return tree.map((node) => {
    if (node.id === nodeId) return updater(node);
    if (node.type === 'folder') return { ...node, children: mapNodeById(node.children, nodeId, updater) };
    return node;
  });
}

function getOrigin(url) {
  try {
    return new URL(url).origin;
  } catch {
    return '';
  }
}

export function toggleFolderCollapsed(tree, folderId) {
  return mapNodeById(tree, folderId, (node) =>
    node.type === 'folder' ? { ...node, collapsed: !node.collapsed } : node
  );
}

export function renameNode(tree, nodeId, newTitle) {
  const cleanTitle = String(newTitle || '').trim();
  if (!cleanTitle || !Array.isArray(tree)) return Array.isArray(tree) ? tree : [];
  return mapNodeById(tree, nodeId, (node) => ({ ...node, title: cleanTitle }));
}

export function updateNodeUrl(tree, nodeId, newUrl) {
  const cleanUrl = typeof newUrl === 'string' ? newUrl.trim() : '';
  if (!cleanUrl || !Array.isArray(tree)) return Array.isArray(tree) ? tree : [];
  return mapNodeById(tree, nodeId, (node) => {
    if (node.type !== 'item') return node;
    const sameOrigin = getOrigin(node.url) && getOrigin(node.url) === getOrigin(cleanUrl);
    return { ...node, url: cleanUrl, favicon: sameOrigin ? node.favicon || '' : '' };
  });
}

function isDescendant(folderNode, targetId) {
  if (!folderNode || folderNode.type !== 'folder') return false;
  return Boolean(findNodeById(folderNode.children, targetId));
}

export function moveNodeToFolder(tree, nodeId, targetFolderId = null) {
  if (!Array.isArray(tree) || nodeId === targetFolderId) return Array.isArray(tree) ? tree : [];
  const target = findNodeById(tree, nodeId);
  if (!target) return tree;
  if (targetFolderId && isDescendant(target, targetFolderId)) return tree;
  return insertNode(removeNodeById(tree, nodeId), targetFolderId, target);
}
