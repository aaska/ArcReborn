import { parseTabTiling } from '../core/tiling-model.js';
import { buildFolderMenu, buildPinnedItemMenu } from './context-menu-builders.js';
import { showContextMenu } from './context-menu.js';
import { el, renderFavicon } from './dom-utils.js';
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

function renderPinnedItemNode(item, depth, menuCtx, actions) {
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
      item.liveTab && parseTabTiling(item.liveTab)
        ? el('span', { className: 'arc-tiled-badge', title: 'Tiled in Split View' }, ['⊞'])
        : null,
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

function renderPinnedFolderNode(folder, depth, menuCtx, actions) {
  const wrapper = el('div', { className: 'arc-folder-wrapper' });
  const header = el(
    'div',
    {
      className: 'arc-item-row arc-folder-row',
      style: `padding-left: ${8 + depth * 14}px`,
      onClick: () => actions.onToggleFolder(folder.id),
      onContextMenu: (event) => showContextMenu(event, buildFolderMenu(folder, menuCtx, actions)),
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
  attachRowDrop(header, true, (payload, zone) => {
    actions.onReorderPinned?.(payload, folder.id, zone);
  });
  wrapper.appendChild(header);

  if (!folder.collapsed && Array.isArray(folder.children)) {
    const childList = el('div', { className: 'arc-folder-children' });
    for (const child of folder.children) {
      childList.appendChild(
        child.type === 'folder'
          ? renderPinnedFolderNode(child, depth + 1, menuCtx, actions)
          : renderPinnedItemNode(child, depth + 1, menuCtx, actions)
      );
    }
    wrapper.appendChild(childList);
  }
  return wrapper;
}

export function renderPinnedSection(spaceName, pinnedTree, actions, menuCtx = {}) {
  const ctx = { ...menuCtx, pinnedTree };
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
    section.appendChild(
      node.type === 'folder'
        ? renderPinnedFolderNode(node, 0, ctx, actions)
        : renderPinnedItemNode(node, 0, ctx, actions)
    );
  }
  return section;
}
