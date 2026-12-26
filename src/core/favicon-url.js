const SAFE_IMAGE_SCHEME_RE = /^(https?:|chrome:|chrome-extension:|vivaldi:|data:image\/)/i;
const FAVICON2_SCHEME_RE = /^(https?:|chrome:|chrome-extension:|vivaldi:)/i;

export function isSafeImageUrl(raw) {
  if (typeof raw !== 'string') {
    return '';
  }
  const trimmed = raw.trim();
  return SAFE_IMAGE_SCHEME_RE.test(trimmed) ? trimmed : '';
}

export function isLocalHost(hostname) {
  const host = String(hostname || '').trim().toLowerCase();
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '[::1]' ||
    host.endsWith('.local')
  );
}

function addUnique(list, seen, candidate) {
  if (!candidate || seen.has(candidate)) {
    return;
  }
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

  if (!rawPageUrl || !FAVICON2_SCHEME_RE.test(rawPageUrl)) {
    return list;
  }

  let parsed = null;
  try {
    parsed = new URL(rawPageUrl);
  } catch {
    return list;
  }

  const isHttp = parsed.protocol === 'http:' || parsed.protocol === 'https:';
  if (isHttp && !isLocalHost(parsed.hostname)) {
    addUnique(
      list,
      seen,
      `https://www.google.com/s2/favicons?sz=64&domain_url=${encodeURIComponent(parsed.origin)}`
    );
    addUnique(
      list,
      seen,
      `chrome://favicon2/?size=32&scaleFactor=2x&pageUrl=${encodeURIComponent(rawPageUrl)}`
    );
    addUnique(list, seen, `${parsed.origin}/favicon.ico`);
    return list;
  }

  addUnique(
    list,
    seen,
    `chrome://favicon2/?size=32&scaleFactor=2x&pageUrl=${encodeURIComponent(rawPageUrl)}`
  );
  return list;
}
