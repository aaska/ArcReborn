const VIVALDI_APP_ID = 'mpognobbkildjkofajifpdfhcoklimli';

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

function pickBestIcon(icons) {
  if (!Array.isArray(icons) || icons.length === 0) return '';
  return [...icons].sort((a, b) => (b.size || 0) - (a.size || 0))[0]?.url || '';
}

function findExtensionWrapper(extId, extName = '') {
  if (typeof document === 'undefined') return null;
  if (extId && typeof globalThis.CSS?.escape === 'function') {
    const exact = document.querySelector(`.toolbar-extensions .ExtensionIcon.${globalThis.CSS.escape(extId)}`);
    if (exact) return exact;
  }
  const items = Array.from(document.querySelectorAll('.toolbar-extensions .ExtensionIcon'));
  const targetName = String(extName || '').trim().toLowerCase();
  return (
    items.find((node) => {
      if (extId && node.classList.contains(extId)) return true;
      const btn = node.querySelector('button');
      const title = String(btn?.title || btn?.getAttribute('aria-label') || '').trim().toLowerCase();
      return targetName && (title === targetName || title.startsWith(targetName));
    }) || null
  );
}

function readLiveToolbarInfo(wrapper) {
  if (!wrapper) {
    return { hasToolbarButton: false, liveIconUrl: '', badgeText: '' };
  }
  const img = wrapper.querySelector('img');
  const badge = wrapper.querySelector('.button-badge');
  return {
    hasToolbarButton: true,
    liveIconUrl: img?.src || '',
    badgeText: badge ? String(badge.textContent || '').trim() : '',
  };
}

export function listActiveExtensions() {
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
      const mapped = all
        .filter((ext) => ext && ext.enabled && ext.type === 'extension' && ext.id !== VIVALDI_APP_ID)
        .map((ext) => {
          const name = ext.name || ext.shortName || ext.id;
          const live = readLiveToolbarInfo(findExtensionWrapper(ext.id, name));
          return {
            id: ext.id,
            name,
            optionsUrl: ext.optionsUrl || '',
            iconUrl: live.liveIconUrl || pickBestIcon(ext.icons),
            badgeText: live.badgeText,
            hasToolbarButton: live.hasToolbarButton,
          };
        });
      const hasAnyToolbar = mapped.some((ext) => ext.hasToolbarButton);
      const filtered = hasAnyToolbar ? mapped.filter((ext) => ext.hasToolbarButton) : mapped;
      filtered.sort((a, b) => a.name.localeCompare(b.name));
      resolve(filtered);
    });
  });
}

export function triggerExtensionAction(ext, windowId) {
  const wrapper = findExtensionWrapper(ext?.id, ext?.name);
  const button = wrapper?.querySelector('button');
  if (button) {
    const toggle = document.querySelector('.toolbar-extensions .ExtensionToggleIcon');
    if (wrapper.classList.contains('ExtensionIcon--Hidden') && toggle) {
      toggle.click();
    }
    button.click();
    return { ok: true, mode: 'toolbar-click' };
  }

  const execUtil = getVivaldi()?.extensionActionUtils?.executeExtensionAction;
  if (typeof execUtil === 'function' && ext?.id && typeof windowId === 'number') {
    try {
      execUtil(ext.id, windowId, (res) => {
        if (res?.popupUrl && getChrome()?.windows?.create) {
          getChrome().windows.create({
            url: res.popupUrl,
            type: 'popup',
            width: 400,
            height: 600,
          });
        }
      });
      return { ok: true, mode: 'action-utils' };
    } catch (err) {
      console.warn('[ArcReborn] executeExtensionAction failed:', err);
    }
  }

  return {
    ok: false,
    mode: 'fallback-url',
    url: ext?.optionsUrl || `vivaldi://extensions/?id=${encodeURIComponent(ext?.id || '')}`,
  };
}
