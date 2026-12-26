import { getFaviconCandidates } from '../core/favicon-url.js';

export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  if (attrs && typeof attrs === 'object') {
    applyAttributes(node, attrs);
  }
  const list = Array.isArray(children) ? children : [children];
  for (const child of list) {
    if (child === null || child === undefined || child === false) {
      continue;
    }
    if (typeof child === 'string' || typeof child === 'number') {
      node.appendChild(document.createTextNode(String(child)));
    } else {
      node.appendChild(child);
    }
  }
  return node;
}

function applyAttributes(node, attrs) {
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) {
      continue;
    }
    if (key === 'className') {
      node.className = String(value);
    } else if (key === 'dataset' && typeof value === 'object') {
      for (const [dataKey, dataValue] of Object.entries(value)) {
        if (dataValue !== undefined && dataValue !== null) {
          node.dataset[dataKey] = String(dataValue);
        }
      }
    } else if (key.startsWith('on') && typeof value === 'function') {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (value === true) {
      node.setAttribute(key, '');
    } else {
      node.setAttribute(key, String(value));
    }
  }
}

export function safeFaviconUrl(item) {
  return getFaviconCandidates(item)[0] || '';
}

export function formatDisplayDomain(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return 'Search or enter URL...';
  }
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.hostname.replace(/^www\./, '');
    }
    return rawUrl.replace(/\/$/, '');
  } catch {
    return rawUrl;
  }
}

export function renderFavicon(item, fallbackLabel = '•') {
  const candidates = getFaviconCandidates(item);
  if (candidates.length === 0) {
    return createInitialBadge(item?.title || item?.url || fallbackLabel);
  }
  let index = 0;
  const img = el('img', {
    className: 'arc-favicon',
    src: candidates[0],
    alt: '',
    loading: 'lazy',
    referrerpolicy: 'no-referrer',
  });
  img.addEventListener('error', () => {
    index += 1;
    if (index < candidates.length) {
      img.src = candidates[index];
      return;
    }
    img.replaceWith(createInitialBadge(item?.title || item?.url || fallbackLabel));
  });
  return img;
}

function createInitialBadge(label) {
  const clean = String(label || '•').trim();
  const initial = clean ? clean[0].toUpperCase() : '•';
  return el('span', { className: 'arc-favicon-fallback', 'aria-hidden': 'true' }, [initial]);
}

const UNSAFE_SVG_TAGS = new Set([
  'script',
  'foreignobject',
  'iframe',
  'object',
  'embed',
  'style',
]);

function sanitizeSvgNode(node) {
  const children = Array.from(node.children || []);
  for (const child of children) {
    if (UNSAFE_SVG_TAGS.has(child.tagName.toLowerCase())) {
      child.remove();
      continue;
    }
    sanitizeSvgNode(child);
  }
  const attrs = Array.from(node.attributes || []);
  for (const attr of attrs) {
    const name = attr.name.toLowerCase();
    const val = attr.value.trim().toLowerCase();
    if (name.startsWith('on') || ((name === 'href' || name === 'xlink:href') && val.startsWith('javascript:'))) {
      node.removeAttribute(attr.name);
    }
  }
}

export function renderWorkspaceIcon(ws) {
  if (ws?.iconType === 'svg' && ws.svgMarkup && typeof DOMParser !== 'undefined') {
    try {
      const parsed = new DOMParser().parseFromString(ws.svgMarkup, 'image/svg+xml');
      const root = parsed.documentElement;
      const hasError = Boolean(parsed.querySelector('parsererror'));
      if (!hasError && root && root.tagName.toLowerCase() === 'svg') {
        sanitizeSvgNode(root);
        const imported = document.importNode(root, true);
        imported.classList.add('arc-space-svg');
        imported.setAttribute('aria-hidden', 'true');
        return imported;
      }
    } catch {
      // fall back to text icon
    }
  }
  return el('span', { className: 'arc-space-text-icon' }, [ws?.icon || '•']);
}

export function debounce(fn, waitMs = 40) {
  let timer = null;
  return (...args) => {
    if (timer !== null) {
      clearTimeout(timer);
    }
    timer = setTimeout(() => {
      timer = null;
      fn(...args);
    }, waitMs);
  };
}
