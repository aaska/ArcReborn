import { DEFAULT_SEARCH_ENGINE_TEMPLATE } from '../constants.js';

const SCHEME_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//;
const UNSAFE_SCHEME_RE = /^(javascript|data|vbscript):/i;
const ABOUT_URL_RE = /^about:[a-z0-9._/-]+$/i;
const LOCALHOST_RE = /^localhost(:\d+)?(\/.*)?$/i;
const IPV4_RE = /^\d{1,3}(\.\d{1,3}){3}(:\d+)?(\/.*)?$/;
const DOMAIN_RE = /^([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(:\d+)?(\/.*)?$/;

export function parseEditableUrl(rawUrl) {
  const trimmed = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!trimmed || /\s/.test(trimmed) || UNSAFE_SCHEME_RE.test(trimmed)) {
    return '';
  }
  if (ABOUT_URL_RE.test(trimmed)) {
    return trimmed;
  }
  return isLikelyUrl(trimmed) ? toNavigableUrl(trimmed) : '';
}

export function isLikelyUrl(rawQuery) {
  if (typeof rawQuery !== 'string') {
    return false;
  }
  const trimmed = rawQuery.trim();
  if (!trimmed || /\s/.test(trimmed)) {
    return false;
  }
  return (
    SCHEME_RE.test(trimmed) ||
    LOCALHOST_RE.test(trimmed) ||
    IPV4_RE.test(trimmed) ||
    DOMAIN_RE.test(trimmed)
  );
}

export function toNavigableUrl(
  rawQuery,
  searchEngineTemplate = DEFAULT_SEARCH_ENGINE_TEMPLATE
) {
  const trimmed = typeof rawQuery === 'string' ? rawQuery.trim() : '';
  if (!trimmed) {
    return '';
  }
  if (SCHEME_RE.test(trimmed)) {
    return trimmed;
  }
  if (LOCALHOST_RE.test(trimmed) || IPV4_RE.test(trimmed)) {
    return `http://${trimmed}`;
  }
  if (DOMAIN_RE.test(trimmed)) {
    return `https://${trimmed}`;
  }
  const template = typeof searchEngineTemplate === 'string' && searchEngineTemplate.includes('%s')
    ? searchEngineTemplate
    : DEFAULT_SEARCH_ENGINE_TEMPLATE;
  return template.replace('%s', encodeURIComponent(trimmed));
}

function scoreTextMatch(text, queryLower, tokens) {
  if (!text) {
    return 0;
  }
  const lower = text.toLowerCase();
  if (lower === queryLower) {
    return 100;
  }
  if (lower.startsWith(queryLower)) {
    return 70;
  }
  if (lower.includes(queryLower)) {
    return 45;
  }
  if (tokens.length > 1 && tokens.every((token) => lower.includes(token))) {
    return 30;
  }
  return 0;
}

function scoreCandidate(title, url, queryLower, tokens, baseBoost) {
  if (!queryLower) {
    return baseBoost;
  }
  const best = Math.max(
    scoreTextMatch(title, queryLower, tokens),
    scoreTextMatch(url, queryLower, tokens)
  );
  return best > 0 ? best + baseBoost : 0;
}

function buildTabResults(tabs, queryLower, tokens) {
  return (Array.isArray(tabs) ? tabs : [])
    .map((tab) => {
      const score = scoreCandidate(tab.title, tab.url, queryLower, tokens, 40);
      return score > 0
        ? {
            kind: 'open-tab',
            id: `tab_${tab.id}`,
            tabId: tab.id,
            title: tab.title || tab.url || 'Untitled',
            subtitle: tab.url || '',
            favicon: tab.favIconUrl || '',
            score,
          }
        : null;
    })
    .filter(Boolean);
}

function buildItemResults(items, kind, baseBoost, queryLower, tokens) {
  return (Array.isArray(items) ? items : [])
    .map((item) => {
      const score = scoreCandidate(item.title, item.url, queryLower, tokens, baseBoost);
      return score > 0
        ? {
            kind,
            id: `${kind}_${item.id}`,
            itemId: item.id,
            title: item.title || item.url || 'Untitled',
            subtitle: item.url || '',
            url: item.url || '',
            favicon: item.favicon || '',
            score,
          }
        : null;
    })
    .filter(Boolean);
}

function buildWorkspaceResults(workspaces, activeSpaceId, queryLower, tokens) {
  return (Array.isArray(workspaces) ? workspaces : [])
    .filter((ws) => ws && ws.id !== activeSpaceId)
    .map((ws) => {
      const score = scoreCandidate(ws.name, '', queryLower, tokens, 10);
      return score > 0
        ? {
            kind: 'workspace',
            id: `ws_${ws.id}`,
            spaceId: ws.id,
            title: `Switch to ${ws.name}`,
            subtitle: 'Space',
            icon: ws.icon || '•',
            score,
          }
        : null;
    })
    .filter(Boolean);
}

export function rankCommandResults({
  query = '',
  tabs = [],
  favorites = [],
  pinnedItems = [],
  workspaces = [],
  activeSpaceId = 'default',
  searchEngineTemplate = DEFAULT_SEARCH_ENGINE_TEMPLATE,
  limit = 12,
}) {
  const trimmed = typeof query === 'string' ? query.trim() : '';
  const queryLower = trimmed.toLowerCase();
  const tokens = queryLower.split(/\s+/).filter(Boolean);

  const results = [
    ...buildTabResults(tabs, queryLower, tokens),
    ...buildItemResults(favorites, 'favorite', 25, queryLower, tokens),
    ...buildItemResults(pinnedItems, 'pinned', 20, queryLower, tokens),
    ...buildWorkspaceResults(workspaces, activeSpaceId, queryLower, tokens),
  ].sort((a, b) => b.score - a.score);

  if (trimmed) {
    const isUrl = isLikelyUrl(trimmed);
    const primaryAction = {
      kind: isUrl ? 'navigate' : 'search',
      id: isUrl ? 'action_navigate' : 'action_search',
      title: isUrl ? `Open ${trimmed}` : `Search "${trimmed}"`,
      subtitle: isUrl ? 'Navigate to URL' : 'Search the web',
      url: toNavigableUrl(trimmed, searchEngineTemplate),
      score: isUrl ? 1000 : 15,
    };
    results.push(primaryAction);
    results.sort((a, b) => b.score - a.score);
  }
  return results.slice(0, limit);
}
