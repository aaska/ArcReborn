import { buildSpaceTileState, groupTodayEntries } from '../core/tiling-model.js';
import { buildTodayTabMenu } from './context-menu-builders.js';
import { showContextMenu } from './context-menu.js';
import { el, renderFavicon } from './dom-utils.js';
import {
  attachDragPayload,
  clearDropClasses,
  getTodayDropZone,
  parseDragPayload,
} from './sidebar-favorites.js';

function applyTodayDropClass(node, zone) {
  clearDropClasses(node);
  node.classList.remove('is-drop-tile');
  if (zone === 'before') {
    node.classList.add('is-drop-before');
  } else if (zone === 'after') {
    node.classList.add('is-drop-after');
  } else {
    node.classList.add('is-drop-tile');
  }
}

function attachTodayDrop(node, onDropZone) {
  node.addEventListener('dragover', (event) => {
    event.preventDefault();
    event.stopPropagation();
    applyTodayDropClass(node, getTodayDropZone(event, node));
  });
  node.addEventListener('dragleave', () => {
    clearDropClasses(node);
    node.classList.remove('is-drop-tile');
  });
  node.addEventListener('drop', (event) => {
    event.preventDefault();
    event.stopPropagation();
    const zone = getTodayDropZone(event, node);
    clearDropClasses(node);
    node.classList.remove('is-drop-tile');
    onDropZone(parseDragPayload(event), zone);
  });
}

function renderSingleTodayRow(tab, menuCtx, actions) {
  const row = el(
    'div',
    {
      className: `arc-item-row arc-today-row${tab.active ? ' is-active' : ''}`,
      title: `${tab.title || tab.url || 'New Tab'} (right-click for Split View & actions)`,
      onClick: () => actions.onActivateTab(tab.id),
      onContextMenu: (event) => showContextMenu(event, buildTodayTabMenu(tab, menuCtx, actions)),
    },
    [
      renderFavicon(tab),
      el('span', { className: 'arc-item-title' }, [tab.title || tab.url || 'New Tab']),
      el('div', { className: 'arc-row-actions' }, [
        !tab.active
          ? el(
              'button',
              {
                type: 'button',
                className: 'arc-icon-btn',
                title: 'Tile side-by-side with active tab',
                onClick: (event) => {
                  event.stopPropagation();
                  actions.onTileWithActive?.(tab.id);
                },
              },
              ['⊞']
            )
          : null,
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
  attachTodayDrop(row, (payload, zone) => {
    if (payload?.kind !== 'tab' || payload.tabId === undefined) {
      return;
    }
    if (zone === 'tile') {
      actions.onTileTabs?.(payload.tabId, tab.id);
    } else {
      actions.onReorderTab?.(payload.tabId, tab.id, zone);
    }
  });
  return row;
}

function renderTiledGroupRow(group, menuCtx, actions) {
  const hasActive = group.tabs.some((tab) => tab.active);
  const container = el('div', {
    className: `arc-tile-group${hasActive ? ' has-active' : ''}`,
    title: 'Tiled tabs linked in Split View (hover for Untile, right-click for actions)',
  });

  for (const tab of group.tabs) {
    const cell = el(
      'div',
      {
        className: `arc-item-row arc-tile-cell${tab.active ? ' is-active' : ''}`,
        title: tab.title || tab.url || 'New Tab',
        onClick: () => actions.onActivateTab(tab.id),
        onContextMenu: (event) => showContextMenu(event, buildTodayTabMenu(tab, menuCtx, actions)),
      },
      [
        renderFavicon(tab),
        el('span', { className: 'arc-item-title' }, [tab.title || tab.url || 'Tab']),
        el(
          'button',
          {
            type: 'button',
            className: 'arc-icon-btn arc-tile-close',
            title: 'Close tab',
            onClick: (event) => {
              event.stopPropagation();
              actions.onCloseTab(tab.id);
            },
          },
          ['×']
        ),
      ]
    );
    attachDragPayload(cell, { kind: 'tab', tabId: tab.id });
    container.appendChild(cell);
  }

  container.appendChild(
    el(
      'button',
      {
        type: 'button',
        className: 'arc-icon-btn arc-tile-untile',
        title: 'Untile tabs',
        onClick: (event) => {
          event.stopPropagation();
          actions.onUntileTabs?.(group.tabs.map((tab) => tab.id));
        },
      },
      ['⊟']
    )
  );

  attachTodayDrop(container, (payload, zone) => {
    if (payload?.kind !== 'tab' || payload.tabId === undefined) {
      return;
    }
    const anchor = zone === 'after' ? group.tabs[group.tabs.length - 1] : group.tabs[0];
    if (zone === 'tile') {
      actions.onTileTabs?.(payload.tabId, group.tabs[0].id);
    } else {
      actions.onReorderTab?.(payload.tabId, anchor.id, zone);
    }
  });
  return container;
}

export function renderTodaySection(todayTabs, actions, menuCtx = {}) {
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

  const allSpaceTabs = menuCtx.allSpaceTabs || todayTabs;
  const { pinnedOwnedTileIds } = buildSpaceTileState(allSpaceTabs, menuCtx.pinnedTree || []);
  const grouped = groupTodayEntries(todayTabs, allSpaceTabs, pinnedOwnedTileIds);
  for (const entry of grouped) {
    section.appendChild(
      entry.kind === 'tile-group'
        ? renderTiledGroupRow(entry, menuCtx, actions)
        : renderSingleTodayRow(entry.tab, menuCtx, actions)
    );
  }
  return section;
}
