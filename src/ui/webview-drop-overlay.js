import { DOM_IDS } from '../constants.js';
import { el } from './dom-utils.js';
import { parseDragPayload } from './sidebar-favorites.js';

export function createWebviewDropOverlay({ onDropSplit }) {
  function makeZone(side, label) {
    const zone = el(
      'div',
      {
        className: `arc-webview-drop-zone is-${side}`,
        onDragOver: (event) => {
          event.preventDefault();
          event.stopPropagation();
          zone.classList.add('is-hover');
        },
        onDragLeave: () => zone.classList.remove('is-hover'),
        onDrop: (event) => {
          event.preventDefault();
          event.stopPropagation();
          zone.classList.remove('is-hover');
          document.body.classList.remove(DOM_IDS.DRAGGING_TAB_CLASS);
          const payload = parseDragPayload(event);
          if (payload) {
            onDropSplit(payload, side);
          }
        },
      },
      [el('span', { className: 'arc-webview-drop-label' }, [label])]
    );
    return zone;
  }

  return el(
    'div',
    {
      id: DOM_IDS.WEBVIEW_DROP,
      className: 'arc-webview-drop-overlay',
      'aria-hidden': 'true',
    },
    [
      makeZone('left', '⊞ Split Left'),
      makeZone('right', '⊞ Split Right'),
    ]
  );
}
