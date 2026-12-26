import {
  createFolderNode,
  createPinnedItemNode,
  normalizeUrl,
} from './sidebar-model.js';
import { normalizeWorkspaces } from './workspace-model.js';

function fallbackLetter(name) {
  const first = String(name || '').trim()[0];
  return first ? first.toUpperCase() : '•';
}

function mergeTreeNodes(existingNodes, incomingNodes, counter) {
  const next = Array.isArray(existingNodes) ? existingNodes.map((n) => ({ ...n })) : [];
  const seenUrls = new Set(
    next.filter((n) => n.type === 'item').map((n) => normalizeUrl(n.url))
  );

  for (const node of Array.isArray(incomingNodes) ? incomingNodes : []) {
    if (!node) {
      continue;
    }
    if (node.type === 'folder') {
      const folderName = String(node.title || 'Folder').trim();
      const match = next.find(
        (n) => n.type === 'folder' && n.title.toLowerCase() === folderName.toLowerCase()
      );
      if (match) {
        match.children = mergeTreeNodes(match.children, node.children, counter);
      } else {
        const created = createFolderNode(folderName);
        created.children = mergeTreeNodes([], node.children, counter);
        next.push(created);
      }
      continue;
    }
    const norm = normalizeUrl(node.url);
    if (!norm || seenUrls.has(norm)) {
      continue;
    }
    seenUrls.add(norm);
    next.push(createPinnedItemNode(node.title || node.url, node.url, node.favicon || ''));
    counter.itemsAdded += 1;
  }
  return next;
}

export function mergeImportIntoState({
  bundle,
  existingWorkspaces = [],
  existingCustomSpaces = [],
  existingFavorites = [],
  existingPinnedBySpace = {},
  existingSpaceThemes = {},
  nowMs = Date.now(),
}) {
  const workspaces = existingWorkspaces.map((ws) => ({ ...ws }));
  const customSpaces = existingCustomSpaces.map((ws) => ({ ...ws }));
  const favorites = [...existingFavorites];
  const pinnedBySpace = { ...existingPinnedBySpace };
  const spaceThemes = { ...existingSpaceThemes };
  const favUrls = new Set(favorites.map((item) => normalizeUrl(item.url)));
  const summary = { spacesAdded: 0, spacesMerged: 0, favoritesAdded: 0, itemsAdded: 0 };

  for (const fav of bundle.favorites || []) {
    const norm = normalizeUrl(fav?.url);
    if (!norm || favUrls.has(norm)) {
      continue;
    }
    favUrls.add(norm);
    favorites.push(createPinnedItemNode(fav.title || fav.url, fav.url, fav.favicon || ''));
    summary.favoritesAdded += 1;
  }

  (bundle.spaces || []).forEach((impSpace, index) => {
    const name = String(impSpace?.name || '').trim();
    if (!name) {
      return;
    }
    const match = workspaces.find((ws) => ws.name.trim().toLowerCase() === name.toLowerCase());
    let targetId;
    if (match) {
      targetId = match.id;
      summary.spacesMerged += 1;
      const shouldUpgradeIcon = impSpace.icon && impSpace.icon.length > 1 && String(match.icon || '').length <= 1;
      if (shouldUpgradeIcon && match.iconType !== 'svg') {
        match.icon = impSpace.icon;
      }
    } else {
      targetId = String(nowMs + index);
      const created = {
        id: targetId,
        name,
        icon: impSpace.icon || fallbackLetter(name),
        iconType: 'text',
        svgMarkup: '',
        isDefault: false,
      };
      customSpaces.push(created);
      workspaces.push(created);
      summary.spacesAdded += 1;
    }
    pinnedBySpace[targetId] = mergeTreeNodes(pinnedBySpace[targetId], impSpace.pinnedTree, summary);
    if (impSpace.themeId && !spaceThemes[targetId]) {
      spaceThemes[targetId] = impSpace.themeId;
    }
  });

  return {
    customSpaces,
    workspaces: normalizeWorkspaces(workspaces, customSpaces),
    favorites,
    pinnedBySpace,
    spaceThemes,
    summary,
  };
}
