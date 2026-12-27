import { buildExtensionMenu } from './context-menu-builders.js';
import { showContextMenu } from './context-menu.js';
import { el } from './dom-utils.js';

const MAX_INLINE_EXTENSIONS = 8;

function renderExtensionIcon(ext) {
  if (ext?.iconUrl) {
    const img = el('img', {
      className: 'arc-favicon',
      src: ext.iconUrl,
      alt: '',
      loading: 'lazy',
    });
    img.addEventListener('error', () => {
      img.replaceWith(el('span', { className: 'arc-favicon-fallback' }, ['🧩']));
    });
    return img;
  }
  return el('span', { className: 'arc-favicon-fallback' }, ['🧩']);
}

export function renderExtensionsStrip(extensions, expanded, actions) {
  const safeList = Array.isArray(extensions) ? extensions : [];
  if (safeList.length === 0) {
    return null;
  }

  const hasOverflow = safeList.length > MAX_INLINE_EXTENSIONS;
  const visible = expanded || !hasOverflow ? safeList : safeList.slice(0, MAX_INLINE_EXTENSIONS);
  const strip = el('div', { className: 'arc-ext-strip', 'aria-label': 'Active Extensions' });

  for (const ext of visible) {
    const tooltip = ext.badgeText ? `${ext.name} (${ext.badgeText})` : ext.name;
    strip.appendChild(
      el(
        'button',
        {
          type: 'button',
          className: 'arc-ext-icon-btn',
          title: tooltip,
          'aria-label': tooltip,
          onClick: (event) => actions.onTriggerExtension?.(ext, event.currentTarget.getBoundingClientRect()),
          onContextMenu: (event) => showContextMenu(event, buildExtensionMenu(ext, actions)),
        },
        [
          renderExtensionIcon(ext),
          ext.badgeText
            ? el('span', { className: 'arc-ext-badge' }, [ext.badgeText.slice(0, 3)])
            : null,
        ]
      )
    );
  }

  if (hasOverflow) {
    const extra = safeList.length - MAX_INLINE_EXTENSIONS;
    strip.appendChild(
      el(
        'button',
        {
          type: 'button',
          className: 'arc-ext-icon-btn arc-ext-more-btn',
          title: expanded ? 'Show fewer extensions' : `Show ${extra} more extensions`,
          onClick: () => actions.onToggleExtExpanded?.(),
        },
        [expanded ? '▴' : `+${extra}`]
      )
    );
  }
  return strip;
}
