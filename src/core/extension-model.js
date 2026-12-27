export const VIVALDI_APP_ID = 'mpognobbkildjkofajifpdfhcoklimli';

function pickBestIcon(icons) {
  if (!Array.isArray(icons) || icons.length === 0) return '';
  return [...icons].sort((a, b) => (b.size || 0) - (a.size || 0))[0]?.url || '';
}

function scoreTabMatch(entryTabId, activeTabId) {
  if (typeof activeTabId === 'number' && entryTabId === activeTabId) return 3;
  if (entryTabId === -1 || entryTabId === undefined || entryTabId === null) return 2;
  return 1;
}

export function mergeActiveExtensions(toolbarEntries = [], managementEntries = [], activeTabId) {
  const mgmtById = new Map();
  for (const ext of Array.isArray(managementEntries) ? managementEntries : []) {
    if (!ext || !ext.enabled || ext.type !== 'extension' || ext.id === VIVALDI_APP_ID) {
      continue;
    }
    mgmtById.set(ext.id, ext);
  }

  const bestToolbarById = new Map();
  const toolbarOrder = [];
  for (const entry of Array.isArray(toolbarEntries) ? toolbarEntries : []) {
    if (!entry || !entry.id || entry.enabled === false || entry.id === VIVALDI_APP_ID) {
      continue;
    }
    const mgmt = mgmtById.get(entry.id);
    if (mgmtById.size > 0 && !mgmt) {
      continue;
    }
    const score = scoreTabMatch(entry.tabId, activeTabId);
    const prev = bestToolbarById.get(entry.id);
    if (!prev) {
      toolbarOrder.push(entry.id);
      bestToolbarById.set(entry.id, { entry, score });
    } else if (score > prev.score) {
      bestToolbarById.set(entry.id, { entry, score });
    }
  }

  const result = [];
  const seen = new Set();

  for (const id of toolbarOrder) {
    const { entry } = bestToolbarById.get(id);
    const mgmt = mgmtById.get(id);
    const name = entry.name || mgmt?.name || mgmt?.shortName || id;
    seen.add(id);
    result.push({
      id,
      name,
      optionsUrl: mgmt?.optionsUrl || '',
      iconUrl: entry.badgeIcon || pickBestIcon(mgmt?.icons),
      badgeText: typeof entry.badgeText === 'string' ? entry.badgeText.trim() : '',
      badgeTooltip: entry.badgeTooltip || name,
      hasToolbarAction: true,
    });
  }

  const extras = [];
  for (const [id, mgmt] of mgmtById.entries()) {
    if (seen.has(id)) continue;
    const name = mgmt.name || mgmt.shortName || id;
    extras.push({
      id,
      name,
      optionsUrl: mgmt.optionsUrl || '',
      iconUrl: pickBestIcon(mgmt.icons),
      badgeText: '',
      badgeTooltip: name,
      hasToolbarAction: false,
    });
  }
  extras.sort((a, b) => a.name.localeCompare(b.name));
  return [...result, ...extras];
}
