import { el } from './dom-utils.js';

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

export function renderExtensionsPanel(extensions, actions) {
  const safeList = Array.isArray(extensions) ? extensions : [];
  const enabledCount = safeList.filter((ext) => ext.enabled).length;

  const listEl = el('div', { className: 'arc-ext-list' });
  if (safeList.length === 0) {
    listEl.appendChild(
      el('div', { className: 'arc-archive-empty' }, ['No extensions found.'])
    );
  } else {
    for (const ext of safeList) {
      listEl.appendChild(
        el(
          'div',
          { className: `arc-ext-row${ext.enabled ? '' : ' is-disabled'}` },
          [
            el(
              'button',
              {
                type: 'button',
                className: 'arc-ext-trigger',
                title: ext.hasToolbarButton ? `Open ${ext.name}` : `Open ${ext.name} settings`,
                onClick: () => actions.onTriggerExtension?.(ext),
              },
              [
                renderExtensionIcon(ext),
                el('span', { className: 'arc-item-title' }, [ext.name]),
              ]
            ),
            ext.optionsUrl
              ? el(
                  'button',
                  {
                    type: 'button',
                    className: 'arc-icon-btn',
                    title: `${ext.name} options`,
                    onClick: () => actions.onOpenExtensionOptions?.(ext),
                  },
                  ['⚙']
                )
              : null,
            el(
              'button',
              {
                type: 'button',
                className: `arc-pill-btn arc-ext-toggle${ext.enabled ? ' is-active' : ''}`,
                title: ext.enabled ? `Disable ${ext.name}` : `Enable ${ext.name}`,
                onClick: () => actions.onToggleExtension?.(ext.id, !ext.enabled),
              },
              [ext.enabled ? 'On' : 'Off']
            ),
          ]
        )
      );
    }
  }

  return el('div', { className: 'arc-archive-drawer arc-ext-panel' }, [
    el('div', { className: 'arc-drawer-section arc-archive-header' }, [
      el('span', { className: 'arc-drawer-title' }, [`Extensions (${enabledCount})`]),
      el(
        'button',
        {
          type: 'button',
          className: 'arc-text-btn',
          onClick: () => actions.onOpenExtensionsPage?.(),
        },
        ['Manage']
      ),
    ]),
    listEl,
  ]);
}
