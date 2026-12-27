import {
  DEFAULT_SIDEBAR_WIDTH,
  DEFAULT_SPACE_ENTRY,
  DEFAULT_SPACE_ID,
  MAX_SIDEBAR_WIDTH,
  MIN_SIDEBAR_WIDTH,
  SPACE_COLOR_PRESETS,
} from '../constants.js';

function normalizeSpaceId(rawId) {
  if (typeof rawId === 'number' && Number.isFinite(rawId)) {
    return String(rawId);
  }
  if (typeof rawId === 'string' && rawId.trim()) {
    return rawId.trim();
  }
  return DEFAULT_SPACE_ID;
}

export function clampSidebarWidth(rawWidth) {
  const numeric = Number(rawWidth);
  if (!Number.isFinite(numeric)) {
    return DEFAULT_SIDEBAR_WIDTH;
  }
  return Math.min(MAX_SIDEBAR_WIDTH, Math.max(MIN_SIDEBAR_WIDTH, Math.round(numeric)));
}

export function parseTabWorkspaceId(tab) {
  const raw = tab?.vivExtData;
  if (!raw) {
    return DEFAULT_SPACE_ID;
  }
  if (typeof raw === 'object') {
    return normalizeSpaceId(raw.workspaceId);
  }
  if (typeof raw !== 'string') {
    return DEFAULT_SPACE_ID;
  }
  try {
    const parsed = JSON.parse(raw);
    return normalizeSpaceId(parsed?.workspaceId);
  } catch {
    return DEFAULT_SPACE_ID;
  }
}

export function serializeVivExtData(existingRaw, updates) {
  let base = {};
  if (existingRaw && typeof existingRaw === 'object') {
    base = { ...existingRaw };
  } else if (typeof existingRaw === 'string') {
    try {
      const parsed = JSON.parse(existingRaw);
      if (parsed && typeof parsed === 'object') {
        base = parsed;
      }
    } catch {
      base = {};
    }
  }
  const merged = { ...base, ...updates };
  if (merged.workspaceId === DEFAULT_SPACE_ID || merged.workspaceId === undefined) {
    delete merged.workspaceId;
  } else if (typeof merged.workspaceId === 'string' && /^\d+$/.test(merged.workspaceId)) {
    merged.workspaceId = Number(merged.workspaceId);
  }
  return JSON.stringify(merged);
}

function normalizeWorkspaceIcon(entry) {
  const firstChar = typeof entry?.name === 'string' ? entry.name.trim()[0] : '';
  const fallbackLetter = firstChar ? firstChar.toUpperCase() : '•';

  if (typeof entry?.emoji === 'string') {
    const emoji = entry.emoji.trim();
    if (emoji && !emoji.startsWith('<')) {
      return { icon: emoji, iconType: 'text', svgMarkup: '' };
    }
  }
  if (typeof entry?.icon === 'string') {
    const rawIcon = entry.icon.trim();
    if (/^<svg[\s>]/i.test(rawIcon)) {
      return { icon: fallbackLetter, iconType: 'svg', svgMarkup: rawIcon };
    }
    if (rawIcon && rawIcon.length <= 4 && !rawIcon.includes('<') && !rawIcon.includes('>')) {
      return { icon: rawIcon, iconType: 'text', svgMarkup: '' };
    }
  }
  return { icon: fallbackLetter, iconType: 'text', svgMarkup: '' };
}

function appendUniqueWorkspaces(target, seen, list) {
  if (!Array.isArray(list)) {
    return;
  }
  for (const item of list) {
    const id = item?.id !== undefined && item?.id !== null ? String(item.id).trim() : '';
    if (!id || seen.has(id)) {
      continue;
    }
    seen.add(id);
    const name = typeof item?.name === 'string' && item.name.trim()
      ? item.name.trim()
      : 'Space';
    const iconInfo = normalizeWorkspaceIcon(item);
    target.push({
      id,
      name,
      icon: iconInfo.icon,
      iconType: iconInfo.iconType,
      svgMarkup: iconInfo.svgMarkup,
      isDefault: false,
    });
  }
}

export function normalizeWorkspaces(rawList, customList = []) {
  const result = [{ ...DEFAULT_SPACE_ENTRY }];
  const seen = new Set([DEFAULT_SPACE_ID]);
  appendUniqueWorkspaces(result, seen, rawList);
  appendUniqueWorkspaces(result, seen, customList);
  return result;
}

export function resolveActiveWorkspaceId(tabs, fallbackId = DEFAULT_SPACE_ID) {
  if (Array.isArray(tabs)) {
    const activeTab = tabs.find((tab) => tab && tab.active);
    if (activeTab) {
      return parseTabWorkspaceId(activeTab);
    }
  }
  return typeof fallbackId === 'string' && fallbackId ? fallbackId : DEFAULT_SPACE_ID;
}

function hashSpaceId(spaceId) {
  let hash = 0;
  const text = String(spaceId ?? DEFAULT_SPACE_ID);
  for (let i = 0; i < text.length; i += 1) {
    hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function toVivaldiMoveWorkspaceId(spaceId) {
  if (!spaceId || spaceId === DEFAULT_SPACE_ID) {
    return 'window';
  }
  const str = String(spaceId).trim();
  if (!str || str === DEFAULT_SPACE_ID) {
    return 'window';
  }
  return /^\d+$/.test(str) ? Number(str) : str;
}

export function toVivaldiCreateWorkspaceId(spaceId) {
  if (!spaceId || spaceId === DEFAULT_SPACE_ID) {
    return 0;
  }
  const str = String(spaceId).trim();
  if (!str || str === DEFAULT_SPACE_ID) {
    return 0;
  }
  return /^\d+$/.test(str) ? Number(str) : undefined;
}

export function isNewBlankTab(tab) {
  const raw = String(tab?.pendingUrl || tab?.url || '').trim().toLowerCase();
  if (!raw || raw === 'about:blank') {
    return true;
  }
  return (
    raw.startsWith('vivaldi://newtab') ||
    raw.startsWith('chrome://newtab') ||
    raw.startsWith('chrome://vivaldi-webui/startpage')
  );
}

export function reorderWorkspaces(workspaces, spaceId, delta) {
  if (!Array.isArray(workspaces) || !spaceId || spaceId === DEFAULT_SPACE_ID || !delta) {
    return Array.isArray(workspaces) ? workspaces : [];
  }
  const index = workspaces.findIndex((ws) => ws && ws.id === spaceId && !ws.isDefault);
  if (index === -1) {
    return workspaces;
  }
  const targetIndex = index + (delta > 0 ? 1 : -1);
  if (targetIndex < 1 || targetIndex >= workspaces.length) {
    return workspaces;
  }
  const next = workspaces.slice();
  const [moved] = next.splice(index, 1);
  next.splice(targetIndex, 0, moved);
  return next;
}

export function applyWorkspaceMetadata(workspaces, spaceMeta = {}) {
  if (!Array.isArray(workspaces)) {
    return [];
  }
  const overrides = spaceMeta?.overrides && typeof spaceMeta.overrides === 'object'
    ? spaceMeta.overrides
    : {};
  const order = Array.isArray(spaceMeta?.order) ? spaceMeta.order : [];

  const patched = workspaces.map((ws) => {
    const ov = overrides[ws.id];
    if (!ov || typeof ov !== 'object') {
      return ws;
    }
    return {
      ...ws,
      name: typeof ov.name === 'string' && ov.name.trim() ? ov.name.trim() : ws.name,
      icon: typeof ov.icon === 'string' && ov.icon.trim() ? ov.icon.trim() : ws.icon,
      iconType: ov.iconType || ws.iconType,
      svgMarkup: ov.svgMarkup !== undefined ? ov.svgMarkup : ws.svgMarkup,
    };
  });

  if (order.length === 0) {
    return patched;
  }
  const defaults = patched.filter((ws) => ws.isDefault || ws.id === DEFAULT_SPACE_ID);
  const rest = patched.filter((ws) => !ws.isDefault && ws.id !== DEFAULT_SPACE_ID);
  const rank = new Map(order.map((id, idx) => [String(id), idx]));
  rest.sort((a, b) => {
    const ra = rank.has(a.id) ? rank.get(a.id) : Number.MAX_SAFE_INTEGER;
    const rb = rank.has(b.id) ? rank.get(b.id) : Number.MAX_SAFE_INTEGER;
    return ra - rb;
  });
  return [...defaults, ...rest];
}

export function getSpaceTheme(spaceId, customThemes = {}) {
  const key = typeof spaceId === 'string' && spaceId ? spaceId : DEFAULT_SPACE_ID;
  const preferredId = customThemes && typeof customThemes === 'object'
    ? customThemes[key]
    : undefined;
  if (preferredId) {
    const matched = SPACE_COLOR_PRESETS.find((preset) => preset.id === preferredId);
    if (matched) {
      return matched;
    }
  }
  if (key === DEFAULT_SPACE_ID) {
    return SPACE_COLOR_PRESETS[0];
  }
  const index = hashSpaceId(key) % SPACE_COLOR_PRESETS.length;
  return SPACE_COLOR_PRESETS[index];
}
