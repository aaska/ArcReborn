import {
  DEFAULT_SPACE_ENTRY,
  DEFAULT_SPACE_ID,
  SPACE_COLOR_PRESETS,
} from '../constants.js';

export function parseTabWorkspaceId(tab) {
  const raw = tab?.vivExtData;
  if (!raw) {
    return DEFAULT_SPACE_ID;
  }
  if (typeof raw === 'object') {
    return typeof raw.workspaceId === 'string' && raw.workspaceId
      ? raw.workspaceId
      : DEFAULT_SPACE_ID;
  }
  if (typeof raw !== 'string') {
    return DEFAULT_SPACE_ID;
  }
  try {
    const parsed = JSON.parse(raw);
    return typeof parsed?.workspaceId === 'string' && parsed.workspaceId
      ? parsed.workspaceId
      : DEFAULT_SPACE_ID;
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
  if (merged.workspaceId === DEFAULT_SPACE_ID) {
    delete merged.workspaceId;
  }
  return JSON.stringify(merged);
}

function normalizeWorkspaceIcon(entry) {
  if (typeof entry?.emoji === 'string' && entry.emoji.trim()) {
    return entry.emoji.trim();
  }
  if (typeof entry?.icon === 'string' && entry.icon.trim()) {
    return entry.icon.trim();
  }
  const firstChar = typeof entry?.name === 'string' ? entry.name.trim()[0] : '';
  return firstChar ? firstChar.toUpperCase() : '•';
}

export function normalizeWorkspaces(rawList) {
  const result = [{ ...DEFAULT_SPACE_ENTRY }];
  if (!Array.isArray(rawList)) {
    return result;
  }
  const seen = new Set([DEFAULT_SPACE_ID]);
  for (const item of rawList) {
    const id = item?.id !== undefined && item?.id !== null ? String(item.id).trim() : '';
    if (!id || seen.has(id)) {
      continue;
    }
    seen.add(id);
    const name = typeof item?.name === 'string' && item.name.trim()
      ? item.name.trim()
      : 'Space';
    result.push({
      id,
      name,
      icon: normalizeWorkspaceIcon(item),
      isDefault: false,
    });
  }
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
