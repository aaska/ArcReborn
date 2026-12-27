import { flattenPinnedItems } from '../core/sidebar-model.js';
import { buildSpaceTileState, parseTabTiling } from '../core/tiling-model.js';
import {
  buildFolderMenu,
  buildPinnedItemMenu,
  buildTodayTabMenu,
} from './context-menu-builders.js';
import { showContextMenu } from './context-menu.js';
import { el, renderFavicon, renderFolderIcon } from './dom-utils.js';
import {
  applyDropClass,
  attachDragPayload,
  clearDropClasses,
  getVerticalDropZone,
  parseDragPayload,
} from './sidebar-favorites.js';

export { renderFavoritesSection, parseDragPayload } from './sidebar-favorites.js';
export { renderTodaySection } from './sidebar-today.js';

function attachRowDrop(node, allowInside, onDropZone) {
  node.addEventListener('dragover', (event) => {
    event.preventDefault();
    event.stopPropagation();
    applyDropClass(node, getVerticalDropZone(event, node, allowInside));
  });
  node.addEventListener('dragleave', () => clearDropClasses(node));
  node.addEventListener('drop', (event) => {
    event.preventDefault();
    event.stopPropagation();
    const zone = getVerticalDropZone(event, node, allowInside);
    clearDropClasses(node);
    onDropZone(parseDragPayload(event), zone);
  });
}

function renderPinnedTileGroup(tabs, depth, pinnedItemByTabId, menuCtx, actions) {
  const hasActive = tabs.some((tab) => tab.active);
  const groupEl = el('div', {
    className: `arc-tile-group${hasActive ? ' has-active' : ''}`,
    style: depth > 0 ? `margin-left: ${depth * 14}px` : null,
    title: 'Tiled tabs linked in Split View (hover for Untile, right-click for actions)',
  });
  for (const tab of tabs) {
    const pinnedItem = pinnedItemByTabId.get(tab.id);
    const title = pinnedItem?.title || tab.title || tab.url || 'Tab';
    const cell = el(
      'div',
      {
        className: `arc-item-row arc-tile-cell${tab.active ? ' is-active' : ''}`,
        title,
        onClick: () => (pinnedItem ? actions.onOpenPinned(pinnedItem) : actions.onActivateTab(tab.id)),
        onContextMenu: (event) =>
          showContextMenu(
            event,
            pinnedItem
              ? buildPinnedItemMenu(pinnedItem, menuCtx, actions)
              : buildTodayTabMenu(tab, menuCtx, actions)
          ),
      },
      [
        renderFavicon(pinnedItem || tab),
        el('span', { className: 'arc-item-title' }, [title]),
        el(
          'button',
          {
            type: 'button',
            className: 'arc-icon-btn arc-tile-close',
            title: pinnedItem ? 'Unload tab' : 'Close tab',
            onClick: (event) => {
              event.stopPropagation();
              if (pinnedItem) actions.onUnloadPinned(pinnedItem);
              else actions.onCloseTab(tab.id);
            },
          },
          [pinnedItem ? '−' : '×']
        ),
      ]
    );
    attachDragPayload(
      cell,
      pinnedItem ? { kind: 'pinned-node', nodeId: pinnedItem.id } : { kind: 'tab', tabId: tab.id }
    );
    groupEl.appendChild(cell);
  }
  groupEl.appendChild(
    el(
      'button',
      {
        type: 'button',
        className: 'arc-icon-btn arc-tile-untile',
        title: 'Untile tabs',
        onClick: (event) => {
          event.stopPropagation();
          actions.onUntileTabs?.(tabs.map((tab) => tab.id));
        },
      },
      ['⊟']
    )
  );
  return groupEl;
}

function renderPinnedItemNode(item, depth, menuCtx, tileState, renderedTileIds, actions) {
  const tileId = item.liveTab ? parseTabTiling(item.liveTab)?.id : null;
  if (tileId && tileState.tileGroupsById.has(tileId)) {
    if (renderedTileIds.has(tileId)) return null;
    renderedTileIds.add(tileId);
    return renderPinnedTileGroup(
      tileState.tileGroupsById.get(tileId),
      depth,
      tileState.pinnedItemByTabId,
      menuCtx,
      actions
    );
  }

  const row = el(
    'div',
    {
      className: `arc-item-row arc-pinned-row${item.isActive ? ' is-active' : ''}${item.liveTab ? ' is-loaded' : ''}`,
      style: `padding-left: ${10 + depth * 14}px`,
      title: item.url,
      onClick: () => actions.onOpenPinned(item),
      onContextMenu: (event) => showContextMenu(event, buildPinnedItemMenu(item, menuCtx, actions)),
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
  attachRowDrop(row, false, (payload, zone) => {
    actions.onReorderPinned?.(payload, item.id, zone);
  });
  return row;
}

function renderPinnedFolderNode(folder, depth, menuCtx, tileState, renderedTileIds, actions) {
  const wrapper = el('div', { className: 'arc-folder-wrapper' });
  const tabCount = flattenPinnedItems(folder.children).length;
  const countLabel = `${tabCount} ${tabCount === 1 ? 'tab' : 'tabs'}`;
  const header = el(
    'div',
    {
      className: 'arc-item-row arc-folder-row',
      style: `padding-left: ${8 + depth * 14}px`,
      title: `${folder.title} (${countLabel})`,
      onClick: () => actions.onToggleFolder(folder.id),
      onContextMenu: (event) => showContextMenu(event, buildFolderMenu(folder, menuCtx, actions)),
    },
    [
      el('span', { className: 'arc-folder-chevron', 'aria-hidden': 'true' }, [folder.collapsed ? '▸' : '▾']),
      renderFolderIcon(folder.collapsed),
      el('span', { className: 'arc-item-title' }, [folder.title]),
      folder.collapsed && tabCount > 0
        ? el('span', { className: 'arc-folder-count', title: `${tabCount} saved ${tabCount === 1 ? 'tab' : 'tabs'}` }, [String(tabCount)])
        : null,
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
  attachRowDrop(header, true, (payload, zone) => {
    actions.onReorderPinned?.(payload, folder.id, zone);
  });
  wrapper.appendChild(header);

  if (!folder.collapsed && Array.isArray(folder.children)) {
    const childList = el('div', { className: 'arc-folder-children' });
    for (const child of folder.children) {
      const rendered = child.type === 'folder'
        ? renderPinnedFolderNode(child, depth + 1, menuCtx, tileState, renderedTileIds, actions)
        : renderPinnedItemNode(child, depth + 1, menuCtx, tileState, renderedTileIds, actions);
      if (rendered) childList.appendChild(rendered);
    }
    wrapper.appendChild(childList);
  }
  return wrapper;
}

export function renderPinnedSection(spaceName, pinnedTree, actions, menuCtx = {}) {
  const ctx = { ...menuCtx, pinnedTree };
  const tileState = buildSpaceTileState(menuCtx.allSpaceTabs || [], pinnedTree);
  const renderedTileIds = new Set();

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
      actions.onDropIntoFolder(parseDragPayload(event), null);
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
    const rendered = node.type === 'folder'
      ? renderPinnedFolderNode(node, 0, ctx, tileState, renderedTileIds, actions)
      : renderPinnedItemNode(node, 0, ctx, tileState, renderedTileIds, actions);
    if (rendered) section.appendChild(rendered);
  }
  return section;
}
