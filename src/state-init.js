import {
  BOOTSTRAP_TIMEOUT_MS,
  DEFAULT_SETTINGS,
  DEFAULT_SPACE_ID,
  STORAGE_KEYS,
} from './constants.js';
import {
  applyWorkspaceMetadata,
  clampSidebarWidth,
  normalizeWorkspaces,
} from './core/workspace-model.js';

export function waitForElement(selector, timeoutMs = BOOTSTRAP_TIMEOUT_MS) {
  const existing = document.querySelector(selector);
  if (existing) {
    return Promise.resolve(existing);
  }
  return new Promise((resolve) => {
    const observer = new MutationObserver(() => {
      const found = document.querySelector(selector);
      if (found) {
        clearTimeout(timer);
        observer.disconnect();
        resolve(found);
      }
    });
    const timer = setTimeout(() => {
      observer.disconnect();
      resolve(null);
    }, timeoutMs);
    observer.observe(document.documentElement, { childList: true, subtree: true });
  });
}

function isObjectRecord(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function buildInitialState(windowId, stored, rawWorkspaces) {
  const customSpaces = Array.isArray(stored[STORAGE_KEYS.CUSTOM_SPACES])
    ? stored[STORAGE_KEYS.CUSTOM_SPACES]
    : [];
  const rawMeta = stored[STORAGE_KEYS.SPACE_META];
  const spaceMeta = {
    order: Array.isArray(rawMeta?.order) ? rawMeta.order : [],
    overrides: isObjectRecord(rawMeta?.overrides) ? rawMeta.overrides : {},
  };
  const sidebarState = stored[STORAGE_KEYS.SIDEBAR_STATE];
  return {
    windowId,
    tabs: [],
    customSpaces,
    spaceMeta,
    workspaces: applyWorkspaceMetadata(normalizeWorkspaces(rawWorkspaces, customSpaces), spaceMeta),
    activeSpaceId: DEFAULT_SPACE_ID,
    favorites: Array.isArray(stored[STORAGE_KEYS.FAVORITES]) ? stored[STORAGE_KEYS.FAVORITES] : [],
    pinnedBySpace: isObjectRecord(stored[STORAGE_KEYS.PINNED_BY_SPACE])
      ? stored[STORAGE_KEYS.PINNED_BY_SPACE]
      : {},
    spaceThemes: isObjectRecord(stored[STORAGE_KEYS.SPACE_THEMES])
      ? stored[STORAGE_KEYS.SPACE_THEMES]
      : {},
    spaceSnapshots: Array.isArray(stored[STORAGE_KEYS.SPACE_SNAPSHOTS])
      ? stored[STORAGE_KEYS.SPACE_SNAPSHOTS]
      : [],
    archive: Array.isArray(stored[STORAGE_KEYS.ARCHIVE]) ? stored[STORAGE_KEYS.ARCHIVE] : [],
    settings: {
      ...DEFAULT_SETTINGS,
      ...(isObjectRecord(stored[STORAGE_KEYS.SETTINGS]) ? stored[STORAGE_KEYS.SETTINGS] : {}),
    },
    collapsed: Boolean(sidebarState?.collapsed),
    sidebarWidth: clampSidebarWidth(sidebarState?.width),
    bindings: {},
    activityMap: {},
    extensions: [],
  };
}
