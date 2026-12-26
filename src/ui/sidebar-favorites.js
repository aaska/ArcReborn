import { el, renderFavicon } from './dom-utils.js';

export function attachDragPayload(node, payload) {
  node.draggable = true;
  node.addEventListener('dragstart', (event) => {
    event.stopPropagation();
    event.dataTransfer?.setData('application/x-arcreborn', JSON.stringify(payload));
    node.classList.add('is-dragging');
  });
  node.addEventListener('dragend', () => node.classList.remove('is-dragging'));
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

export function renderFavoritesSection(favoriteEntries, actions) {
  const grid = el('div', {
    className: 'arc-favorites-grid',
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
    grid.appendChild(tile);
  }
  return grid;
}
