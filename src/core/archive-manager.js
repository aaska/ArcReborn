import { MAX_ARCHIVE_ITEMS } from '../constants.js';
import { normalizeUrl } from './sidebar-model.js';

export function isArchivableTab(tab, boundTabIds = new Set()) {
  if (!tab || tab.id === undefined || tab.id === null) {
    return false;
  }
  if (tab.active || tab.audible || tab.pinned) {
    return false;
  }
  if (boundTabIds && boundTabIds.has(tab.id)) {
    return false;
  }
  return true;
}

export function findStaleTabs(tabs, activityMap, boundTabIds, nowMs, timeoutMs) {
  if (!Array.isArray(tabs) || !timeoutMs || timeoutMs <= 0) {
    return [];
  }
  const safeActivity = activityMap && typeof activityMap === 'object' ? activityMap : {};
  return tabs.filter((tab) => {
    if (!isArchivableTab(tab, boundTabIds)) {
      return false;
    }
    const lastActiveAt = safeActivity[tab.id];
    if (typeof lastActiveAt !== 'number' || Number.isNaN(lastActiveAt)) {
      return false;
    }
    return nowMs - lastActiveAt >= timeoutMs;
  });
}

export function buildArchiveEntry(tab, spaceId, archivedAtMs = Date.now()) {
  const url = typeof tab?.url === 'string' ? tab.url : '';
  return {
    id: `arc_${archivedAtMs}_${tab?.id ?? Math.random().toString(36).slice(2, 8)}`,
    title: typeof tab?.title === 'string' && tab.title.trim() ? tab.title.trim() : url || 'Untitled',
    url,
    favicon: typeof tab?.favIconUrl === 'string' ? tab.favIconUrl : '',
    spaceId: typeof spaceId === 'string' && spaceId ? spaceId : 'default',
    archivedAt: archivedAtMs,
  };
}

export function appendArchiveEntries(
  existingArchive = [],
  newEntries = [],
  maxItems = MAX_ARCHIVE_ITEMS
) {
  const safeExisting = Array.isArray(existingArchive) ? existingArchive : [];
  const safeNew = Array.isArray(newEntries) ? newEntries : [];
  const combined = [...safeNew, ...safeExisting];
  const deduped = [];
  const seenUrls = new Set();

  for (const entry of combined) {
    if (!entry || !entry.url) {
      continue;
    }
    const norm = normalizeUrl(entry.url);
    if (seenUrls.has(norm)) {
      continue;
    }
    seenUrls.add(norm);
    deduped.push(entry);
    if (deduped.length >= maxItems) {
      break;
    }
  }
  return deduped;
}
