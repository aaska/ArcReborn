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

export function renderFolderIcon(collapsed) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'arc-folder-icon');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.4');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');

  if (collapsed) {
    const body = document.createElementNS(ns, 'path');
    body.setAttribute(
      'd',
      'M2 4.5C2 3.67 2.67 3 3.5 3h2.6c.45 0 .88.2 1.17.55l.66.8c.24.29.6.45.97.45H12.5c.83 0 1.5.67 1.5 1.5v5.2c0 .83-.67 1.5-1.5 1.5h-9c-.83 0-1.5-.67-1.5-1.5v-7Z'
    );
    body.setAttribute('fill', 'currentColor');
    body.setAttribute('fill-opacity', '0.16');
    svg.appendChild(body);
  } else {
    const back = document.createElementNS(ns, 'path');
    back.setAttribute(
      'd',
      'M2 11.5v-7C2 3.67 2.67 3 3.5 3h2.6c.45 0 .88.2 1.17.55l.66.8c.24.29.6.45.97.45H12c.83 0 1.5.67 1.5 1.5V7'
    );
    const flap = document.createElementNS(ns, 'path');
    flap.setAttribute(
      'd',
      'M2.1 11.7l1.15-4.1c.13-.47.56-.8 1.05-.8h9.5c.65 0 1.12.62.94 1.25l-1.05 3.7c-.2.74-.87 1.25-1.64 1.25H3.15c-.68 0-1.2-.65-1.05-1.3Z'
    );
    flap.setAttribute('fill', 'currentColor');
    flap.setAttribute('fill-opacity', '0.22');
    svg.appendChild(back);
    svg.appendChild(flap);
  }
  return svg;
}

export function renderPuzzleIcon() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'arc-ext-toggle-svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('width', '15');
  svg.setAttribute('height', '15');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.35');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute(
    'd',
    'M5.5 3.5a1.5 1.5 0 0 1 3 0V4h2.2A1.3 1.3 0 0 1 12 5.3v2.2h.5a1.5 1.5 0 0 1 0 3H12v2.2a1.3 1.3 0 0 1-1.3 1.3H8.5v-.5a1.5 1.5 0 0 0-3 0v.5H3.3A1.3 1.3 0 0 1 2 12.7v-2.2h.5a1.5 1.5 0 0 0 0-3H2V5.3A1.3 1.3 0 0 1 3.3 4h2.2v-.5Z'
  );
  path.setAttribute('fill', 'currentColor');
  path.setAttribute('fill-opacity', '0.14');
  svg.appendChild(path);
  return svg;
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
