import { el, renderFavicon } from './dom-utils.js';
import { attachDragPayload, parseDragPayload } from './sidebar-favorites.js';

export { renderFavoritesSection, parseDragPayload } from './sidebar-favorites.js';

function renderPinnedItemNode(item, depth, actions) {
  const row = el(
    'div',
    {
      className: `arc-item-row arc-pinned-row${item.isActive ? ' is-active' : ''}${item.liveTab ? ' is-loaded' : ''}`,
      style: `padding-left: ${10 + depth * 14}px`,
      title: item.url,
      onClick: () => actions.onOpenPinned(item),
    },
    [
      renderFavicon(item),
      el('span', { className: 'arc-item-title' }, [item.title || item.url]),
      item.liveTab ? el('span', { className: 'arc-live-dot', title: 'Loaded' }) : null,
      el('div', { className: 'arc-row-actions' }, [
        item.liveTab
          ? el(
              'button',
              {
                type: 'button',
                className: 'arc-icon-btn',
                title: 'Unload (reset to pinned URL)',
                onClick: (event) => {
                  event.stopPropagation();
                  actions.onUnloadPinned(item);
                },
              },
              ['−']
            )
          : null,
        el(
          'button',
          {
            type: 'button',
            className: 'arc-icon-btn',
            title: 'Unpin',
            onClick: (event) => {
              event.stopPropagation();
              actions.onDeleteNode(item.id);
            },
          },
          ['×']
        ),
      ]),
    ]
  );
  attachDragPayload(row, { kind: 'pinned-node', nodeId: item.id });
  return row;
}

function renderPinnedFolderNode(folder, depth, actions) {
  const wrapper = el('div', { className: 'arc-folder-wrapper' });
  const header = el(
    'div',
    {
      className: 'arc-item-row arc-folder-row',
      style: `padding-left: ${8 + depth * 14}px`,
      onClick: () => actions.onToggleFolder(folder.id),
      onDragOver: (event) => {
        event.preventDefault();
        event.stopPropagation();
        header.classList.add('is-drop-target');
      },
      onDragLeave: () => header.classList.remove('is-drop-target'),
      onDrop: (event) => {
        event.preventDefault();
        event.stopPropagation();
        header.classList.remove('is-drop-target');
        const payload = parseDragPayload(event);
        actions.onDropIntoFolder(payload, folder.id);
      },
    },
    [
      el('span', { className: 'arc-folder-chevron' }, [folder.collapsed ? '▸' : '▾']),
      el('span', { className: 'arc-item-title' }, [folder.title]),
      el('div', { className: 'arc-row-actions' }, [
        el(
          'button',
          {
            type: 'button',
            className: 'arc-icon-btn',
            title: 'Rename folder',
            onClick: (event) => {
              event.stopPropagation();
              actions.onRenameFolder(folder);
            },
          },
          ['✎']
        ),
        el(
          'button',
          {
            type: 'button',
            className: 'arc-icon-btn',
            title: 'Delete folder',
            onClick: (event) => {
              event.stopPropagation();
              actions.onDeleteNode(folder.id);
            },
          },
          ['×']
        ),
      ]),
    ]
  );
  attachDragPayload(header, { kind: 'pinned-node', nodeId: folder.id });
  wrapper.appendChild(header);

  if (!folder.collapsed && Array.isArray(folder.children)) {
    const childList = el('div', { className: 'arc-folder-children' });
    for (const child of folder.children) {
      childList.appendChild(
        child.type === 'folder'
          ? renderPinnedFolderNode(child, depth + 1, actions)
          : renderPinnedItemNode(child, depth + 1, actions)
      );
    }
    wrapper.appendChild(childList);
  }
  return wrapper;
}

export function renderPinnedSection(spaceName, pinnedTree, actions) {
  const section = el('div', {
    className: 'arc-pinned-section',
    onDragOver: (event) => {
      event.preventDefault();
      section.classList.add('is-drop-target');
    },
    onDragLeave: () => section.classList.remove('is-drop-target'),
    onDrop: (event) => {
      event.preventDefault();
      section.classList.remove('is-drop-target');
      const payload = parseDragPayload(event);
      actions.onDropIntoFolder(payload, null);
    },
  });

  section.appendChild(
    el('div', { className: 'arc-section-header' }, [
      el('span', { className: 'arc-section-label' }, [spaceName || 'Pinned']),
      el(
        'button',
        {
          type: 'button',
          className: 'arc-text-btn',
          title: 'Create folder',
          onClick: () => actions.onCreateFolder(),
        },
        ['+ Folder']
      ),
    ])
  );

  for (const node of pinnedTree) {
    section.appendChild(
      node.type === 'folder'
        ? renderPinnedFolderNode(node, 0, actions)
        : renderPinnedItemNode(node, 0, actions)
    );
  }
  return section;
}

export function renderTodaySection(todayTabs, actions) {
  const section = el('div', { className: 'arc-today-section' });
  section.appendChild(
    el('div', { className: 'arc-divider-row' }, [
      el('span', { className: 'arc-divider-line' }),
      el('span', { className: 'arc-divider-label' }, ['Today']),
      el('span', { className: 'arc-divider-line' }),
      el(
        'button',
        {
          type: 'button',
          className: 'arc-clear-btn',
          title: 'Clear Today tabs to Archive',
          onClick: () => actions.onClearToday(),
        },
        ['Clear']
      ),
    ])
  );

  section.appendChild(
    el(
      'button',
      {
        type: 'button',
        className: 'arc-new-tab-btn',
        onClick: () => actions.onOpenCommandBar(''),
      },
      ['+ New Tab']
    )
  );

  for (const tab of todayTabs) {
    const row = el(
      'div',
      {
        className: `arc-item-row arc-today-row${tab.active ? ' is-active' : ''}`,
        title: tab.url || tab.title,
        onClick: () => actions.onActivateTab(tab.id),
      },
      [
        renderFavicon(tab),
        el('span', { className: 'arc-item-title' }, [tab.title || tab.url || 'New Tab']),
        el('div', { className: 'arc-row-actions' }, [
          el(
            'button',
            {
              type: 'button',
              className: 'arc-icon-btn',
              title: 'Pin tab to Space',
              onClick: (event) => {
                event.stopPropagation();
                actions.onPinTab(tab.id);
              },
            },
            ['⌖']
          ),
          el(
            'button',
            {
              type: 'button',
              className: 'arc-icon-btn',
              title: 'Close tab',
              onClick: (event) => {
                event.stopPropagation();
                actions.onCloseTab(tab.id);
              },
            },
            ['×']
          ),
        ]),
      ]
    );
    attachDragPayload(row, { kind: 'tab', tabId: tab.id });
    section.appendChild(row);
  }
  return section;
}
