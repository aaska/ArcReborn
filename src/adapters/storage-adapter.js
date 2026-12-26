import { DEFAULT_SPACE_ID, VIVALDI_PREF_KEYS } from '../constants.js';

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

function unwrapWorkspacePref(raw) {
  if (Array.isArray(raw)) {
    return raw;
  }
  if (Array.isArray(raw?.value)) {
    return raw.value;
  }
  return [];
}

export function getWorkspaces() {
  const prefs = getVivaldi()?.prefs;
  if (!prefs?.get) {
    return Promise.resolve([]);
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) {
        return;
      }
      settled = true;
      resolve(unwrapWorkspacePref(value));
    };
    try {
      const maybePromise = prefs.get(VIVALDI_PREF_KEYS.WORKSPACES_LIST, (value) => {
        if (lastErrorMessage()) {
          finish([]);
          return;
        }
        finish(value);
      });
      if (maybePromise && typeof maybePromise.then === 'function') {
        maybePromise.then(finish).catch(() => finish([]));
      }
    } catch (err) {
      console.warn('[ArcReborn] getWorkspaces failed:', err);
      finish([]);
    }
  });
}

export function saveWorkspacesList(workspaces) {
  const prefs = getVivaldi()?.prefs;
  if (!prefs?.set || !Array.isArray(workspaces)) {
    return Promise.resolve(false);
  }
  const serialized = workspaces
    .filter((ws) => ws && ws.id !== DEFAULT_SPACE_ID && !ws.isDefault)
    .map((ws) => ({
      id: /^\d+$/.test(String(ws.id)) ? Number(ws.id) : String(ws.id),
      name: String(ws.name || 'Space'),
      emoji: ws.iconType === 'svg' ? '' : (typeof ws.icon === 'string' ? ws.icon : ''),
      icon: ws.svgMarkup || '',
    }));
  try {
    prefs.set({ path: VIVALDI_PREF_KEYS.WORKSPACES_ENABLED, value: true });
    prefs.set({ path: VIVALDI_PREF_KEYS.WORKSPACES_LIST, value: serialized });
    return Promise.resolve(true);
  } catch (err) {
    console.warn('[ArcReborn] saveWorkspacesList failed:', err);
    return Promise.resolve(false);
  }
}

export function onWorkspacesChanged(callback) {
  const prefs = getVivaldi()?.prefs;
  if (!prefs?.onChanged?.addListener || typeof callback !== 'function') {
    return () => {};
  }
  const handler = (change) => {
    if (change?.path === VIVALDI_PREF_KEYS.WORKSPACES_LIST) {
      callback(unwrapWorkspacePref(change.value));
    }
  };
  prefs.onChanged.addListener(handler);
  return () => {
    prefs.onChanged.removeListener?.(handler);
  };
}

export function loadState(keys) {
  const storage = getChrome()?.storage?.local;
  if (storage?.get) {
    return new Promise((resolve) => {
      storage.get(keys, (items) => {
        if (lastErrorMessage()) {
          resolve({});
          return;
        }
        resolve(items && typeof items === 'object' ? items : {});
      });
    });
  }
  const result = {};
  for (const key of keys) {
    try {
      const raw = globalThis.localStorage?.getItem(key);
      if (raw) {
        result[key] = JSON.parse(raw);
      }
    } catch {
      // ignore corrupted localStorage entries
    }
  }
  return Promise.resolve(result);
}

export function saveState(partial) {
  if (!partial || typeof partial !== 'object') {
    return Promise.resolve(false);
  }
  const storage = getChrome()?.storage?.local;
  if (storage?.set) {
    return new Promise((resolve) => {
      storage.set(partial, () => {
        const err = lastErrorMessage();
        if (err) {
          console.warn('[ArcReborn] saveState failed:', err);
          resolve(false);
          return;
        }
        resolve(true);
      });
    });
  }
  for (const [key, value] of Object.entries(partial)) {
    try {
      globalThis.localStorage?.setItem(key, JSON.stringify(value));
    } catch {
      return Promise.resolve(false);
    }
  }
  return Promise.resolve(true);
}
