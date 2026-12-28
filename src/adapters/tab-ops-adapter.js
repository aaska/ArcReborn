import {
  serializeVivExtData,
  toVivaldiCreateWorkspaceId,
  toVivaldiMoveWorkspaceId,
} from '../core/workspace-model.js';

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

export function updateTabWorkspace(tabId, existingVivExtData, spaceId) {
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

export function duplicateTab(tabId) {
  const tabsApi = getChrome()?.tabs;
  if (!tabsApi?.duplicate || typeof tabId !== 'number') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    tabsApi.duplicate(tabId, (tab) => {
      const err = lastErrorMessage();
      if (err) {
        console.warn('[ArcReborn] tabs.duplicate failed:', err);
        resolve(null);
        return;
      }
      resolve(tab ?? null);
    });
  });
}

export function setTabMuted(tabId, muted) {
  const tabsApi = getChrome()?.tabs;
  if (!tabsApi?.update || typeof tabId !== 'number') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    tabsApi.update(tabId, { muted: Boolean(muted) }, (tab) => {
      const err = lastErrorMessage();
      if (err) {
        console.warn('[ArcReborn] setTabMuted failed:', err);
        resolve(null);
        return;
      }
      resolve(tab ?? null);
    });
  });
}

export function updateTabUrl(tabId, url) {
  const tabsApi = getChrome()?.tabs;
  if (!tabsApi?.update || typeof tabId !== 'number' || typeof url !== 'string' || !url) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    tabsApi.update(tabId, { url }, (tab) => {
      const err = lastErrorMessage();
      if (err) {
        console.warn('[ArcReborn] tabs.update url failed:', err);
        resolve(null);
        return;
      }
      resolve(tab ?? null);
    });
  });
}

export function goBackTab(tabId) {
  const tabsApi = getChrome()?.tabs;
  if (!tabsApi?.goBack || typeof tabId !== 'number') {
    return Promise.resolve(false);
  }
  return new Promise((resolve) => {
    tabsApi.goBack(tabId, () => {
      const err = lastErrorMessage();
      if (err) {
        console.warn('[ArcReborn] tabs.goBack failed:', err);
        resolve(false);
        return;
      }
      resolve(true);
    });
  });
}

export function goForwardTab(tabId) {
  const tabsApi = getChrome()?.tabs;
  if (!tabsApi?.goForward || typeof tabId !== 'number') {
    return Promise.resolve(false);
  }
  return new Promise((resolve) => {
    tabsApi.goForward(tabId, () => {
      const err = lastErrorMessage();
      if (err) {
        console.warn('[ArcReborn] tabs.goForward failed:', err);
        resolve(false);
        return;
      }
      resolve(true);
    });
  });
}

export function reloadTab(tabId, bypassCache = false) {
  const tabsApi = getChrome()?.tabs;
  if (!tabsApi?.reload || typeof tabId !== 'number') {
    return Promise.resolve(false);
  }
  return new Promise((resolve) => {
    tabsApi.reload(tabId, { bypassCache: Boolean(bypassCache) }, () => {
      const err = lastErrorMessage();
      if (err) {
        console.warn('[ArcReborn] tabs.reload failed:', err);
        resolve(false);
        return;
      }
      resolve(true);
    });
  });
}

export function restartVivaldiUi(cssOnly = false) {
  if (cssOnly && typeof document !== 'undefined') {
    const link = document.head?.querySelector('link[rel="stylesheet"][href*="arc-reborn.css"]');
    if (link) {
      link.setAttribute('href', `arcreborn/styles/arc-reborn.css?t=${Date.now()}`);
    }
    return Promise.resolve(Boolean(link));
  }
  const restartFn = getVivaldi()?.runtimePrivate?.restart;
  if (typeof restartFn === 'function') {
    try {
      restartFn();
      return Promise.resolve(true);
    } catch (err) {
      console.warn('[ArcReborn] runtimePrivate.restart failed:', err);
    }
  }
  const tabsApi = getChrome()?.tabs;
  if (tabsApi?.create) {
    tabsApi.create({ url: 'vivaldi://restart', active: true }, () => {
      lastErrorMessage();
    });
    return Promise.resolve(true);
  }
  globalThis.window?.location?.reload?.();
  return Promise.resolve(true);
}

export async function applyTabExtDataUpdates(updates) {
  const tabsApi = getChrome()?.tabs;
  if (!tabsApi?.update || !Array.isArray(updates) || updates.length === 0) {
    return false;
  }
  await Promise.all(
    updates.map(
      ({ tabId, vivExtData }) =>
        new Promise((resolve) => {
          tabsApi.update(tabId, { vivExtData }, () => {
            const err = lastErrorMessage();
            if (err) {
              console.warn('[ArcReborn] vivExtData update failed:', err);
            }
            resolve();
          });
        })
    )
  );
  return true;
}
