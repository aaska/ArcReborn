import { buildExtensionMenu } from './context-menu-builders.js';
import { showContextMenu } from './context-menu.js';
import { el, renderPuzzleIcon } from './dom-utils.js';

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
    return [];
  }

  const toggleTitle = expanded ? 'Hide extensions' : `Extensions (${safeList.length})`;
  const toggleBtn = el(
    'button',
    {
      type: 'button',
      className: `arc-ext-toggle-btn${expanded ? ' is-active' : ''}`,
      title: toggleTitle,
      'aria-label': toggleTitle,
      'aria-expanded': expanded ? 'true' : 'false',
      onClick: () => actions.onToggleExtExpanded?.(),
      onContextMenu: (event) => {
        event.preventDefault();
        actions.onOpenExtensionsPage?.();
      },
    },
    [renderPuzzleIcon()]
  );

  if (!expanded) {
    return [toggleBtn];
  }

  const strip = el('div', { className: 'arc-ext-strip', 'aria-label': 'Active Extensions' });
  for (const ext of safeList) {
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
  return [toggleBtn, strip];
}
