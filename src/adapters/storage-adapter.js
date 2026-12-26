import { VIVALDI_PREF_KEYS } from '../constants.js';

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

export function getWorkspaces() {
  const prefs = getVivaldi()?.prefs;
  if (!prefs?.get) {
    return Promise.resolve([]);
  }
  return new Promise((resolve) => {
    try {
      prefs.get(VIVALDI_PREF_KEYS.WORKSPACES_LIST, (value) => {
        if (lastErrorMessage()) {
          resolve([]);
          return;
        }
        resolve(Array.isArray(value) ? value : []);
      });
    } catch (err) {
      console.warn('[ArcReborn] getWorkspaces failed:', err);
      resolve([]);
    }
  });
}

export function onWorkspacesChanged(callback) {
  const prefs = getVivaldi()?.prefs;
  if (!prefs?.onChanged?.addListener || typeof callback !== 'function') {
    return () => {};
  }
  const handler = (change) => {
    if (change?.path === VIVALDI_PREF_KEYS.WORKSPACES_LIST) {
      callback(Array.isArray(change.value) ? change.value : []);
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
