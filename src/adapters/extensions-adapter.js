const VIVALDI_APP_ID = 'mpognobbkildjkofajifpdfhcoklimli';

function getChrome() {
  return typeof globalThis.chrome === 'object' ? globalThis.chrome : null;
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
        if (lastErrorMessage() || typeof downloadId !== 'number') {
          resolve(false);
          return;
        }
        resolve(true);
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

function pickBestIcon(icons) {
  if (!Array.isArray(icons) || icons.length === 0) {
    return '';
  }
  const sorted = [...icons].sort((a, b) => (b.size || 0) - (a.size || 0));
  return sorted[0]?.url || '';
}

function findToolbarButton(ext) {
  if (typeof document === 'undefined') {
    return null;
  }
  const buttons = Array.from(document.querySelectorAll('.toolbar-extensions .ExtensionIcon button'));
  const extName = String(ext?.name || '').trim().toLowerCase();
  return (
    buttons.find((btn) => {
      const id = btn.closest('.ExtensionIcon')?.id || btn.id || '';
      const title = String(btn.title || btn.getAttribute('aria-label') || '').trim().toLowerCase();
      return (ext?.id && id.includes(ext.id)) || (extName && title === extName) || (extName && title.startsWith(extName));
    }) || null
  );
}

export function listExtensions() {
  const mgmt = getChrome()?.management;
  if (!mgmt?.getAll) {
    return Promise.resolve([]);
  }
  return new Promise((resolve) => {
    mgmt.getAll((all) => {
      if (lastErrorMessage() || !Array.isArray(all)) {
        resolve([]);
        return;
      }
      const list = all
        .filter((ext) => ext && ext.type === 'extension' && ext.id !== VIVALDI_APP_ID)
        .map((ext) => ({
          id: ext.id,
          name: ext.name || ext.shortName || ext.id,
          enabled: Boolean(ext.enabled),
          optionsUrl: ext.optionsUrl || '',
          iconUrl: pickBestIcon(ext.icons),
          hasToolbarButton: Boolean(findToolbarButton(ext)),
        }))
        .sort((a, b) => {
          if (a.enabled !== b.enabled) return a.enabled ? -1 : 1;
          return a.name.localeCompare(b.name);
        });
      resolve(list);
    });
  });
}

export function triggerExtensionAction(ext) {
  const button = findToolbarButton(ext);
  if (button) {
    const toggle = document.querySelector('.toolbar-extensions .ExtensionToggleIcon');
    const wrapper = button.closest('.ExtensionIcon--Hidden');
    if (wrapper && toggle) {
      toggle.click();
    }
    button.click();
    return { ok: true, mode: 'popup' };
  }
  return {
    ok: false,
    mode: 'fallback-url',
    url: ext?.optionsUrl || `vivaldi://extensions/?id=${encodeURIComponent(ext?.id || '')}`,
  };
}

export function setExtensionEnabled(extId, enabled) {
  const mgmt = getChrome()?.management;
  if (!mgmt?.setEnabled || !extId) {
    return Promise.resolve(false);
  }
  return new Promise((resolve) => {
    mgmt.setEnabled(extId, Boolean(enabled), () => {
      resolve(!lastErrorMessage());
    });
  });
}
