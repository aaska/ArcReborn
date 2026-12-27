import { mergeActiveExtensions } from '../core/extension-model.js';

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

export async function exportJsonFile(filename, data) {
  const text = JSON.stringify(data, null, 2);

  if (typeof globalThis.showSaveFilePicker === 'function') {
    try {
      const handle = await globalThis.showSaveFilePicker({
        suggestedName: filename,
        types: [{ description: 'JSON File', accept: { 'application/json': ['.json'] } }],
      });
      const writable = await handle.createWritable();
      await writable.write(text);
      await writable.close();
      return { ok: true, method: 'picker', message: `Exported ${filename}` };
    } catch (err) {
      if (err?.name === 'AbortError') {
        return { ok: false, cancelled: true, message: 'Export cancelled' };
      }
      console.warn('[ArcReborn] showSaveFilePicker failed:', err);
    }
  }

  const downloads = getChrome()?.downloads;
  if (downloads?.download) {
    const dataUrl = `data:application/json;charset=utf-8,${encodeURIComponent(text)}`;
    const ok = await new Promise((resolve) => {
      downloads.download({ url: dataUrl, filename, saveAs: true }, (downloadId) => {
        resolve(!lastErrorMessage() && typeof downloadId === 'number');
      });
    });
    if (ok) {
      return { ok: true, method: 'downloads', message: `Exported ${filename}` };
    }
  }

  try {
    await navigator.clipboard?.writeText(text);
    return { ok: true, method: 'clipboard', message: `Copied ${filename} JSON to clipboard` };
  } catch {
    return { ok: false, method: 'none', message: 'Export failed: no download method available' };
  }
}

function getToolbarExtensions() {
  const fn = getVivaldi()?.extensionActionUtils?.getToolbarExtensions;
  if (typeof fn !== 'function') return Promise.resolve([]);
  return new Promise((resolve) => {
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      resolve(Array.isArray(val) ? val : []);
    };
    try {
      const maybePromise = fn((list) => finish(lastErrorMessage() ? [] : list));
      if (maybePromise && typeof maybePromise.then === 'function') {
        maybePromise.then(finish).catch(() => finish([]));
      }
    } catch {
      finish([]);
    }
  });
}

function getManagementExtensions() {
  const fn = getChrome()?.management?.getAll;
  if (typeof fn !== 'function') return Promise.resolve([]);
  return new Promise((resolve) => {
    try {
      fn((list) => resolve(lastErrorMessage() || !Array.isArray(list) ? [] : list));
    } catch {
      resolve([]);
    }
  });
}

export async function listActiveExtensions(activeTabId) {
  const [toolbarEntries, mgmtEntries] = await Promise.all([
    getToolbarExtensions(),
    getManagementExtensions(),
  ]);
  return mergeActiveExtensions(toolbarEntries, mgmtEntries, activeTabId);
}

function callNativeExecuteAction(extId, windowId) {
  const fn = getVivaldi()?.extensionActionUtils?.executeExtensionAction;
  if (typeof fn !== 'function' || !extId || typeof windowId !== 'number') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = (res) => {
      if (settled) return;
      settled = true;
      resolve(res || {});
    };
    try {
      const maybePromise = fn(extId, windowId, (res) => finish(lastErrorMessage() ? null : res));
      if (maybePromise && typeof maybePromise.then === 'function') {
        maybePromise.then(finish).catch(() => finish(null));
      }
    } catch {
      finish(null);
    }
  });
}

export async function triggerExtensionAction(ext, windowId) {
  const extId = ext?.id;
  const nativeRes = await callNativeExecuteAction(extId, windowId);
  if (nativeRes !== null) {
    return {
      ok: true,
      mode: nativeRes.popupUrl ? 'popup' : 'action',
      popupUrl: nativeRes.popupUrl || '',
      openPanelOnActionClick: Boolean(nativeRes.openPanelOnActionClick),
      extensionId: nativeRes.extensionId || extId,
    };
  }

  if (typeof document !== 'undefined' && extId && typeof globalThis.CSS?.escape === 'function') {
    const btn = document.querySelector(`.toolbar-extensions .ExtensionIcon.${globalThis.CSS.escape(extId)} button`);
    if (btn) {
      btn.click();
      return { ok: true, mode: 'toolbar-click', popupUrl: '' };
    }
  }

  return {
    ok: false,
    mode: 'fallback-url',
    url: ext?.optionsUrl || `vivaldi://extensions/?id=${encodeURIComponent(extId || '')}`,
  };
}
