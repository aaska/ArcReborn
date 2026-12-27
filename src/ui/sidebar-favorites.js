import { DOM_IDS } from '../constants.js';
import { buildFavoriteMenu } from './context-menu-builders.js';
import { showContextMenu } from './context-menu.js';
import { el, renderFavicon } from './dom-utils.js';

export function attachDragPayload(node, payload) {
  node.draggable = true;
  node.addEventListener('dragstart', (event) => {
    event.stopPropagation();
    event.dataTransfer?.setData('application/x-arcreborn', JSON.stringify(payload));
    node.classList.add('is-dragging');
    if (payload?.kind === 'tab' || payload?.kind === 'pinned-node' || payload?.kind === 'favorite') {
      document.body.classList.add(DOM_IDS.DRAGGING_TAB_CLASS);
    }
  });
  node.addEventListener('dragend', () => {
    node.classList.remove('is-dragging');
    document.body.classList.remove(DOM_IDS.DRAGGING_TAB_CLASS);
  });
}

export function parseDragPayload(event) {
  const raw = event.dataTransfer?.getData('application/x-arcreborn');
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function clearDropClasses(node) {
  node.classList.remove('is-drop-before', 'is-drop-after', 'is-drop-target');
}

export function getVerticalDropZone(event, node, allowInside = false) {
  const rect = node.getBoundingClientRect();
  const ratio = rect.height > 0 ? (event.clientY - rect.top) / rect.height : 0.5;
  if (allowInside && ratio >= 0.25 && ratio <= 0.75) {
    return 'inside';
  }
  return ratio < 0.5 ? 'before' : 'after';
}

export function getTodayDropZone(event, node) {
  const rect = node.getBoundingClientRect();
  const xRatio = rect.width > 0 ? (event.clientX - rect.left) / rect.width : 0;
  const yRatio = rect.height > 0 ? (event.clientY - rect.top) / rect.height : 0.5;
  if (xRatio >= 0.55 || (yRatio >= 0.25 && yRatio <= 0.75)) {
    return 'tile';
  }
  return yRatio < 0.5 ? 'before' : 'after';
}

export function applyDropClass(node, zone) {
  clearDropClasses(node);
  if (zone === 'before') node.classList.add('is-drop-before');
  else if (zone === 'after') node.classList.add('is-drop-after');
  else node.classList.add('is-drop-target');
}

function getHorizontalDropZone(event, node) {
  const rect = node.getBoundingClientRect();
  const ratio = rect.width > 0 ? (event.clientX - rect.left) / rect.width : 0.5;
  return ratio < 0.5 ? 'before' : 'after';
}

export function renderFavoritesSection(favoriteEntries, actions) {
  const cols = favoriteEntries.length > 0 ? Math.min(5, favoriteEntries.length) : 5;
  const grid = el('div', {
    className: 'arc-favorites-grid',
    style: `--arc-fav-cols: ${cols}`,
    onDragOver: (event) => {
      event.preventDefault();
      grid.classList.add('is-drop-target');
    },
    onDragLeave: () => grid.classList.remove('is-drop-target'),
    onDrop: (event) => {
      event.preventDefault();
      grid.classList.remove('is-drop-target');
      const payload = parseDragPayload(event);
      if (payload?.kind === 'tab' && payload.tabId !== undefined) {
        actions.onAddFavoriteFromTab(payload.tabId);
      }
    },
  });

  if (favoriteEntries.length === 0) {
    grid.appendChild(
      el('div', { className: 'arc-favorites-empty' }, ['Drop tabs here for Favorites'])
    );
    return grid;
  }

  for (const fav of favoriteEntries) {
    const tile = el(
      'div',
      {
        className: `arc-fav-tile${fav.isActive ? ' is-active' : ''}${fav.liveTab ? ' is-loaded' : ''}`,
        title: fav.title || fav.url,
        onClick: () => actions.onOpenFavorite(fav),
        onContextMenu: (event) => showContextMenu(event, buildFavoriteMenu(fav, actions)),
        onDragOver: (event) => {
          event.preventDefault();
          event.stopPropagation();
          applyDropClass(tile, getHorizontalDropZone(event, tile));
        },
        onDragLeave: () => clearDropClasses(tile),
        onDrop: (event) => {
          event.preventDefault();
          event.stopPropagation();
          const zone = getHorizontalDropZone(event, tile);
          clearDropClasses(tile);
          const payload = parseDragPayload(event);
          if (payload?.kind === 'favorite' && payload.itemId) {
            actions.onReorderFavorite?.(payload.itemId, fav.id, zone);
          } else if (payload?.kind === 'tab' && payload.tabId !== undefined) {
            actions.onAddFavoriteFromTab(payload.tabId);
          }
        },
      },
      [
        renderFavicon(fav),
        el(
          'button',
          {
            type: 'button',
            className: 'arc-fav-remove',
            title: fav.liveTab ? 'Unload tab' : 'Remove favorite',
            onClick: (event) => {
              event.stopPropagation();
              actions.onRemoveOrUnloadFavorite(fav);
            },
          },
          ['×']
        ),
      ]
    );
    attachDragPayload(tile, { kind: 'favorite', itemId: fav.id });
    grid.appendChild(tile);
  }
  return grid;
}
