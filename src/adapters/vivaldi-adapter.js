import { DEFAULT_SPACE_ID, DEFAULT_START_URL } from '../constants.js';
import {
  parseTabWorkspaceId,
  serializeVivExtData,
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
      if (lastErrorMessage()) {
        resolve(undefined);
        return;
      }
      resolve(win?.id);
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

export async function createTabInSpace(windowId, url, spaceId = DEFAULT_SPACE_ID) {
  const tabsApi = getChrome()?.tabs;
  if (!tabsApi?.create) {
    return null;
  }
  const createProps = { url: url || DEFAULT_START_URL, active: true };
  if (typeof windowId === 'number') {
    createProps.windowId = windowId;
  }
  if (spaceId && spaceId !== DEFAULT_SPACE_ID) {
    createProps.vivExtData = serializeVivExtData({}, { workspaceId: spaceId });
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
  delete createProps.vivExtData;
  const fallbackTab = await new Promise((resolve) => {
    tabsApi.create(createProps, (tab) => resolve(lastErrorMessage() ? null : tab ?? null));
  });
  if (fallbackTab && spaceId && spaceId !== DEFAULT_SPACE_ID) {
    await updateTabWorkspace(fallbackTab.id, fallbackTab.vivExtData, spaceId);
  }
  return fallbackTab;
}

export async function switchWorkspace(windowId, targetSpaceId, tabs = [], activityMap = {}) {
  const spaceTabs = tabs.filter((tab) => parseTabWorkspaceId(tab) === targetSpaceId);
  if (spaceTabs.length === 0) {
    return createTabInSpace(windowId, DEFAULT_START_URL, targetSpaceId);
  }
  const sorted = [...spaceTabs].sort(
    (a, b) => (activityMap[b.id] || 0) - (activityMap[a.id] || 0)
  );
  return activateTab(sorted[0].id);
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
