import {
  createFolderNode,
  createPinnedItemNode,
} from './sidebar-model.js';

export { mergeImportIntoState } from './import-merger.js';

const ARC_ICON_EMOJIS = Object.freeze({
  planet: '🪐',
  star: '⭐',
  heart: '❤️',
  bookmark: '🔖',
  folder: '📁',
  code: '💻',
});

function fallbackLetter(name) {
  const first = String(name || '').trim()[0];
  return first ? first.toUpperCase() : '•';
}

function pairCodableArray(arr) {
  const map = new Map();
  if (!Array.isArray(arr)) {
    return map;
  }
  for (let i = 0; i < arr.length - 1; i += 2) {
    if (typeof arr[i] === 'string' && arr[i + 1] && typeof arr[i + 1] === 'object') {
      map.set(arr[i], arr[i + 1]);
    }
  }
  return map;
}

function collectDiaUrls(node) {
  if (!node || typeof node !== 'object') {
    return [];
  }
  if (node.type === 'url' && typeof node.url === 'string' && node.url.trim()) {
    return [createPinnedItemNode(node.name || node.url, node.url.trim())];
  }
  if (!Array.isArray(node.children)) {
    return [];
  }
  return node.children.flatMap(collectDiaUrls);
}

function convertDiaChildren(children) {
  if (!Array.isArray(children)) {
    return [];
  }
  const result = [];
  for (const child of children) {
    if (!child || typeof child !== 'object') {
      continue;
    }
    if (child.type === 'folder') {
      const folder = createFolderNode(child.name || 'Folder');
      folder.children = convertDiaChildren(child.children);
      result.push(folder);
    } else if (child.type === 'url' && typeof child.url === 'string' && child.url.trim()) {
      result.push(createPinnedItemNode(child.name || child.url, child.url.trim()));
    }
  }
  return result;
}

export function parseDiaBookmarksJson(data) {
  if (!data?.roots || typeof data.roots !== 'object') {
    throw new Error('Invalid Dia/Chromium Bookmarks JSON: missing "roots" object.');
  }
  const barChildren = data.roots.bookmark_bar?.children;
  const topNodes = Array.isArray(barChildren) && barChildren.length > 0
    ? barChildren
    : (Array.isArray(data.roots.other?.children) ? data.roots.other.children : []);

  const favorites = [];
  const spaces = [];
  for (const node of topNodes) {
    if (!node || node.type !== 'folder') {
      continue;
    }
    const name = String(node.name || '').trim() || 'Space';
    if (name.toLowerCase() === 'favorites') {
      favorites.push(...collectDiaUrls(node));
    } else {
      spaces.push({
        name,
        icon: fallbackLetter(name),
        themeId: null,
        pinnedTree: convertDiaChildren(node.children),
      });
    }
  }
  return { version: 1, source: 'dia', favorites, spaces };
}

function resolveArcIcon(spaceObj) {
  const iconType = spaceObj?.customInfo?.iconType;
  if (typeof iconType?.emoji_v2 === 'string' && iconType.emoji_v2.trim()) {
    return iconType.emoji_v2.trim();
  }
  const mapped = typeof iconType?.icon === 'string'
    ? ARC_ICON_EMOJIS[iconType.icon.toLowerCase()]
    : '';
  return mapped || fallbackLetter(spaceObj?.title);
}

function findArcPinnedContainerId(spaceObj) {
  const ids = spaceObj?.containerIDs;
  if (!Array.isArray(ids)) {
    return null;
  }
  const idx = ids.indexOf('pinned');
  return idx !== -1 && typeof ids[idx + 1] === 'string' ? ids[idx + 1] : null;
}

function convertArcChildren(childIds, itemsById) {
  if (!Array.isArray(childIds)) {
    return [];
  }
  const result = [];
  for (const id of childIds) {
    const item = itemsById.get(id);
    if (!item?.data) {
      continue;
    }
    if (item.data.tab?.savedURL) {
      const title = item.title || item.data.tab.savedTitle || item.data.tab.savedURL;
      result.push(createPinnedItemNode(title, item.data.tab.savedURL));
    } else if (item.data.list) {
      const folder = createFolderNode(item.title || 'Folder');
      folder.children = convertArcChildren(item.childrenIds, itemsById);
      result.push(folder);
    } else if (item.data.splitView) {
      result.push(...convertArcChildren(item.childrenIds, itemsById));
    }
  }
  return result;
}

export function parseArcSidebarJson(data) {
  const containers = data?.sidebar?.containers;
  if (!Array.isArray(containers)) {
    throw new Error('Invalid Arc StorableSidebar.json: missing "sidebar.containers".');
  }
  const main = containers.find((c) => c && Array.isArray(c.items) && Array.isArray(c.spaces));
  if (!main) {
    throw new Error('Invalid Arc StorableSidebar.json: could not locate spaces container.');
  }
  const itemsById = pairCodableArray(main.items);
  const spacesById = pairCodableArray(main.spaces);

  const favorites = [];
  if (Array.isArray(main.topAppsContainerIDs)) {
    for (const entry of main.topAppsContainerIDs) {
      if (typeof entry === 'string') {
        const containerItem = itemsById.get(entry);
        favorites.push(...convertArcChildren(containerItem?.childrenIds, itemsById));
      }
    }
  }

  const spaces = [];
  for (const spaceObj of spacesById.values()) {
    const name = String(spaceObj?.title || '').trim() || 'Space';
    const pinnedId = findArcPinnedContainerId(spaceObj);
    const pinnedContainer = pinnedId ? itemsById.get(pinnedId) : null;
    spaces.push({
      name,
      icon: resolveArcIcon(spaceObj),
      themeId: null,
      pinnedTree: convertArcChildren(pinnedContainer?.childrenIds, itemsById),
    });
  }
  return { version: 1, source: 'arc', favorites, spaces };
}

export function parseImportPayload(raw) {
  const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (!data || typeof data !== 'object') {
    throw new Error('Import file must contain a valid JSON object.');
  }
  if (data.version === 1 && Array.isArray(data.spaces)) {
    return {
      version: 1,
      source: data.source || 'bundle',
      favorites: Array.isArray(data.favorites) ? data.favorites : [],
      spaces: data.spaces,
    };
  }
  if (Array.isArray(data.sidebar?.containers)) {
    return parseArcSidebarJson(data);
  }
  if (data.roots && typeof data.roots === 'object') {
    return parseDiaBookmarksJson(data);
  }
  throw new Error('Unrecognized JSON format. Expected Dia Bookmarks, Arc StorableSidebar.json, or ArcReborn bundle.');
}
