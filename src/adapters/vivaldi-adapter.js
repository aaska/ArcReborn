import { DEFAULT_SPACE_ID, DEFAULT_START_URL } from '../constants.js';
import {
  parseTabWorkspaceId,
  serializeVivExtData,
  toVivaldiCreateWorkspaceId,
  toVivaldiMoveWorkspaceId,
} from '../core/workspace-model.js';

export {
  getWorkspaces,
  loadState,
  onWorkspacesChanged,
  saveState,
  saveWorkspacesList,
} from './storage-adapter.js';

function getChrome() {
  return typeof globalThis.chrome === 'object' ? globalThis.chrome : null;
}

function getVivaldi() {
  return typeof globalThis.vivaldi === 'object' ? globalThis.vivaldi : null;
}

function lastErrorMessage() {
  const err = getChrome()?.runtime?.lastError;
  return err ? err.message || String(err) : null;
}

export function getCurrentWindowId() {
  if (typeof globalThis.window?.vivaldiWindowId === 'number') {
    return Promise.resolve(globalThis.window.vivaldiWindowId);
  }
  const windowsApi = getChrome()?.windows;
  if (!windowsApi?.getCurrent) {
    return Promise.resolve(undefined);
  }
  return new Promise((resolve) => {
    windowsApi.getCurrent({}, (win) => {
      resolve(lastErrorMessage() ? undefined : win?.id);
    });
  });
}

export function queryWindowTabs(windowId) {
  const tabsApi = getChrome()?.tabs;
  if (!tabsApi?.query) {
    return Promise.resolve([]);
  }
  const filter = typeof windowId === 'number' ? { windowId } : { currentWindow: true };
  return new Promise((resolve) => {
    tabsApi.query(filter, (tabs) => {
      if (lastErrorMessage()) {
        resolve([]);
        return;
      }
      resolve(Array.isArray(tabs) ? tabs : []);
    });
  });
}

export function queryAllTabs() {
  const tabsApi = getChrome()?.tabs;
  if (!tabsApi?.query) {
    return Promise.resolve([]);
  }
  return new Promise((resolve) => {
    tabsApi.query({}, (tabs) => {
      if (lastErrorMessage()) {
        resolve([]);
        return;
      }
      resolve(Array.isArray(tabs) ? tabs : []);
    });
  });
}

export function activateTab(tabId) {
  const tabsApi = getChrome()?.tabs;
  if (!tabsApi?.update || tabId === undefined || tabId === null) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    tabsApi.update(tabId, { active: true }, (tab) => {
      if (lastErrorMessage()) {
        resolve(null);
        return;
      }
      if (tab?.windowId !== undefined && getChrome()?.windows?.update) {
        getChrome().windows.update(tab.windowId, { focused: true }, () => {
          lastErrorMessage();
          resolve(tab);
        });
        return;
      }
      resolve(tab ?? null);
    });
  });
}

export function closeTabs(tabIds) {
  const tabsApi = getChrome()?.tabs;
  const ids = (Array.isArray(tabIds) ? tabIds : [tabIds]).filter(
    (id) => typeof id === 'number'
  );
  if (!tabsApi?.remove || ids.length === 0) {
    return Promise.resolve(false);
  }
  return new Promise((resolve) => {
    tabsApi.remove(ids, () => {
      const err = lastErrorMessage();
      if (err) {
        console.warn('[ArcReborn] closeTabs failed:', err);
        resolve(false);
        return;
      }
      resolve(true);
    });
  });
}

export function notifyActiveWorkspace(windowId, spaceId) {
  const tabsPrivate = getVivaldi()?.tabsPrivate;
  if (typeof windowId !== 'number' || !tabsPrivate?.notifyActiveWorkspace) {
    return Promise.resolve(false);
  }
  const numericId = toVivaldiCreateWorkspaceId(spaceId) ?? 0;
  try {
    const result = tabsPrivate.notifyActiveWorkspace(windowId, numericId);
    if (result && typeof result.then === 'function') {
      return result.then(() => true).catch((err) => {
        console.warn('[ArcReborn] notifyActiveWorkspace failed:', err);
        return false;
      });
    }
    return Promise.resolve(true);
  } catch (err) {
    console.warn('[ArcReborn] notifyActiveWorkspace failed:', err);
    return Promise.resolve(false);
  }
}

function updateTabWorkspace(tabId, existingVivExtData, spaceId) {
  const tabsApi = getChrome()?.tabs;
  if (!tabsApi?.update || !tabId) {
    return Promise.resolve(null);
  }
  const vivExtData = serializeVivExtData(existingVivExtData, {
    workspaceId: spaceId,
  });
  return new Promise((resolve) => {
    tabsApi.update(tabId, { vivExtData }, (updated) => {
      const err = lastErrorMessage();
      if (err) {
        console.warn('[ArcReborn] vivExtData update failed:', err);
        resolve(null);
        return;
      }
      resolve(updated ?? null);
    });
  });
}

export function moveTabToIndex(tabId, index) {
  const tabsApi = getChrome()?.tabs;
  if (!tabsApi?.move || typeof tabId !== 'number' || !Number.isInteger(index) || index < 0) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    tabsApi.move(tabId, { index }, (tab) => {
      const err = lastErrorMessage();
      if (err) {
        console.warn('[ArcReborn] tabs.move failed:', err);
        resolve(null);
        return;
      }
      resolve(tab ?? null);
    });
  });
}

export async function moveTabToSpace(tabIds, targetSpaceId) {
  const ids = (Array.isArray(tabIds) ? tabIds : [tabIds]).filter(
    (id) => typeof id === 'number'
  );
  if (ids.length === 0) {
    return false;
  }
  const moveFn = getVivaldi()?.tabsPrivate?.move;
  if (typeof moveFn === 'function') {
    const payload = {
      tabIds: ids,
      target: 'last',
      tweaks: ['do-not-reparent', 'allow-pin-mix'],
      workspaceId: toVivaldiMoveWorkspaceId(targetSpaceId),
      debug: 'ArcReborn.moveToWorkspace',
    };
    try {
      const result = moveFn(payload);
      if (result && typeof result.then === 'function') {
        await result;
      }
      return true;
    } catch (err) {
      console.warn('[ArcReborn] tabsPrivate.move failed, falling back:', err);
    }
  }
  const results = await Promise.all(
    ids.map((id) => updateTabWorkspace(id, null, targetSpaceId))
  );
  return results.some(Boolean);
}

export async function createTabInSpace(windowId, url, spaceId = DEFAULT_SPACE_ID) {
  const tabsApi = getChrome()?.tabs;
  if (!tabsApi?.create) {
    return null;
  }
  const createProps = { url: url || DEFAULT_START_URL, active: true };
  if (typeof windowId === 'number') {
    createProps.windowId = windowId;
  }
  const vivaldiWorkspaceId = toVivaldiCreateWorkspaceId(spaceId);
  if (vivaldiWorkspaceId !== undefined) {
    createProps.workspaceId = vivaldiWorkspaceId;
  }
  const created = await new Promise((resolve) => {
    try {
      tabsApi.create(createProps, (tab) => resolve(lastErrorMessage() ? null : tab ?? null));
    } catch {
      resolve(null);
    }
  });
  if (created) {
    return created;
  }
  delete createProps.workspaceId;
  const fallbackTab = await new Promise((resolve) => {
    tabsApi.create(createProps, (tab) => resolve(lastErrorMessage() ? null : tab ?? null));
  });
  if (fallbackTab && typeof fallbackTab.id === 'number') {
    await moveTabToSpace([fallbackTab.id], spaceId);
  }
  return fallbackTab;
}

export async function switchWorkspace(windowId, targetSpaceId, tabs = [], activityMap = {}) {
  await notifyActiveWorkspace(windowId, targetSpaceId);
  const spaceTabs = tabs.filter((tab) => parseTabWorkspaceId(tab) === targetSpaceId);
  if (spaceTabs.length === 0) {
    return createTabInSpace(windowId, DEFAULT_START_URL, targetSpaceId);
  }
  const sorted = [...spaceTabs].sort(
    (a, b) => (activityMap[b.id] || 0) - (activityMap[a.id] || 0)
  );
  return activateTab(sorted[0].id);
}

export function subscribeTabCreated(onCreated) {
  const event = getChrome()?.tabs?.onCreated;
  if (!event?.addListener || typeof onCreated !== 'function') {
    return () => {};
  }
  event.addListener(onCreated);
  return () => event.removeListener?.(onCreated);
}

export function subscribeTabEvents(onChange) {
  const tabsApi = getChrome()?.tabs;
  if (!tabsApi || typeof onChange !== 'function') {
    return () => {};
  }
  const events = [
    tabsApi.onCreated,
    tabsApi.onUpdated,
    tabsApi.onRemoved,
    tabsApi.onActivated,
    tabsApi.onMoved,
    tabsApi.onReplaced,
  ].filter((ev) => ev?.addListener);
  for (const ev of events) {
    ev.addListener(onChange);
  }
  return () => {
    for (const ev of events) {
      ev.removeListener?.(onChange);
    }
  };
}
