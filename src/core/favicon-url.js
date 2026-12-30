const SAFE_IMAGE_SCHEME_RE = /^(https?:|chrome:|chrome-extension:|vivaldi:|data:image\/)/i;
const FAVICON2_SCHEME_RE = /^(https?:|chrome:|chrome-extension:|vivaldi:)/i;
const SYNTHETIC_FAVICON_RE = /^(chrome:\/\/favicon2?\/|https:\/\/www\.google\.com\/s2\/favicons)/i;
const IPV4_RE = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
const IPV6_PRIVATE_RE = /^(f[cd][0-9a-f]{2}|fe80):/i;
const LOCAL_SUFFIXES = [
  '.local',
  '.lan',
  '.home',
  '.internal',
  '.home.arpa',
  '.localdomain',
  '.intranet',
  '.ts.net',
];

export function isSafeImageUrl(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  return SAFE_IMAGE_SCHEME_RE.test(trimmed) ? trimmed : '';
}

export function isPersistableFaviconUrl(raw) {
  const safe = isSafeImageUrl(raw);
  return safe && !SYNTHETIC_FAVICON_RE.test(safe) ? safe : '';
}

function isPrivateIpv4(host) {
  const match = IPV4_RE.exec(host);
  if (!match) return false;
  const [a, b, c, d] = match.slice(1).map(Number);
  if ([a, b, c, d].some((n) => n < 0 || n > 255)) return false;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127)
  );
}

export function isLocalHost(hostname) {
  const host = String(hostname || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return false;
  if (host === 'localhost' || host === '::1' || IPV6_PRIVATE_RE.test(host)) return true;
  if (IPV4_RE.test(host)) return isPrivateIpv4(host);
  if (!host.includes('.') && !host.includes(':')) return true;
  return LOCAL_SUFFIXES.some((suffix) => host.endsWith(suffix));
}

function addUnique(list, seen, candidate) {
  if (!candidate || seen.has(candidate)) return;
  seen.add(candidate);
  list.push(candidate);
}

export function getFaviconCandidates(item) {
  const list = [];
  const seen = new Set();

  addUnique(list, seen, isSafeImageUrl(item?.liveTab?.favIconUrl));
  addUnique(list, seen, isSafeImageUrl(item?.favIconUrl));
  addUnique(list, seen, isSafeImageUrl(item?.favicon));

  const rawPageUrl = typeof item?.liveTab?.url === 'string' && item.liveTab.url.trim()
    ? item.liveTab.url.trim()
    : (typeof item?.url === 'string' ? item.url.trim() : '');

  if (!rawPageUrl || !FAVICON2_SCHEME_RE.test(rawPageUrl)) return list;

  let parsed = null;
  try {
    parsed = new URL(rawPageUrl);
  } catch {
    return list;
  }

  const favicon2Url = `chrome://favicon2/?size=32&scaleFactor=2x&pageUrl=${encodeURIComponent(rawPageUrl)}`;
  const isHttp = parsed.protocol === 'http:' || parsed.protocol === 'https:';
  if (isHttp && !isLocalHost(parsed.hostname)) {
    addUnique(list, seen, `https://www.google.com/s2/favicons?sz=64&domain_url=${encodeURIComponent(parsed.origin)}`);
    addUnique(list, seen, favicon2Url);
    addUnique(list, seen, `${parsed.origin}/favicon.ico`);
    return list;
  }

  if (isHttp) {
    addUnique(list, seen, `${parsed.origin}/favicon.ico`);
  }
  addUnique(list, seen, favicon2Url);
  return list;
}

function normalizedHost(rawUrl) {
  try {
    return new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

function sameSiteHost(urlA, urlB) {
  const hostA = normalizedHost(urlA);
  return Boolean(hostA && hostA === normalizedHost(urlB));
}

function resolveTabFavicon(item, tabsById, bindings) {
  const liveTab = tabsById.get(bindings[item.id]);
  if (!liveTab) return '';
  const icon = isPersistableFaviconUrl(liveTab.favIconUrl);
  if (!icon || icon === item.favicon) return '';
  return sameSiteHost(item.url, liveTab.url || liveTab.pendingUrl) ? icon : '';
}

function syncTreeFavicons(nodes, tabsById, bindings) {
  if (!Array.isArray(nodes)) return { nodes: [], changed: false };
  let changed = false;
  const next = nodes.map((node) => {
    if (!node) return node;
    if (node.type === 'folder') {
      const sub = syncTreeFavicons(node.children, tabsById, bindings);
      if (!sub.changed) return node;
      changed = true;
      return { ...node, children: sub.nodes };
    }
    if (node.type === 'item') {
      const icon = resolveTabFavicon(node, tabsById, bindings);
      if (!icon) return node;
      changed = true;
      return { ...node, favicon: icon };
    }
    return node;
  });
  return { nodes: changed ? next : nodes, changed };
}

export function syncFaviconsFromTabs({ tabs = [], favorites = [], pinnedBySpace = {}, bindings = {} }) {
  const tabsById = new Map((Array.isArray(tabs) ? tabs : []).map((tab) => [tab.id, tab]));
  const safeFavs = Array.isArray(favorites) ? favorites : [];
  let favoritesChanged = false;
  const nextFavorites = safeFavs.map((item) => {
    const icon = resolveTabFavicon(item, tabsById, bindings);
    if (!icon) return item;
    favoritesChanged = true;
    return { ...item, favicon: icon };
  });

  const safePinned = pinnedBySpace && typeof pinnedBySpace === 'object' ? pinnedBySpace : {};
  let pinnedChanged = false;
  const nextPinned = { ...safePinned };
  for (const [spaceId, tree] of Object.entries(safePinned)) {
    const synced = syncTreeFavicons(tree, tabsById, bindings);
    if (synced.changed) {
      pinnedChanged = true;
      nextPinned[spaceId] = synced.nodes;
    }
  }

  return {
    favorites: favoritesChanged ? nextFavorites : safeFavs,
    pinnedBySpace: pinnedChanged ? nextPinned : safePinned,
    favoritesChanged,
    pinnedChanged,
  };
}
