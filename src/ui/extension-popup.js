import { DOM_IDS } from '../constants.js';
import { el } from './dom-utils.js';

let activeCleanup = null;
let activeExtensionId = null;

export function hideExtensionPopup() {
  if (typeof activeCleanup === 'function') {
    const fn = activeCleanup;
    activeCleanup = null;
    fn();
  }
  activeExtensionId = null;
  const existing = document.getElementById(DOM_IDS.EXT_POPUP);
  if (existing) {
    existing.remove();
  }
}

function clampPopupPosition(container, width, height, anchorRect) {
  const leftBase = anchorRect ? anchorRect.left : 12;
  const topBase = anchorRect ? anchorRect.bottom + 6 : 64;
  const maxLeft = Math.max(8, window.innerWidth - width - 8);
  const maxTop = Math.max(8, window.innerHeight - height - 8);
  container.style.width = `${width}px`;
  container.style.height = `${height}px`;
  container.style.left = `${Math.max(8, Math.min(leftBase, maxLeft))}px`;
  container.style.top = `${Math.max(8, Math.min(topBase, maxTop))}px`;
}

export function showExtensionPopup({ extensionId, popupUrl, windowId, anchorRect }) {
  if (!extensionId || !popupUrl) {
    return;
  }
  if (activeExtensionId === extensionId && document.getElementById(DOM_IDS.EXT_POPUP)) {
    hideExtensionPopup();
    return;
  }
  hideExtensionPopup();
  activeExtensionId = extensionId;

  const container = el('div', {
    id: DOM_IDS.EXT_POPUP,
    className: 'arc-ext-popup ignore-react-onclickoutside',
  });

  const webview = document.createElement('webview');
  webview.setAttribute('windowId', String(windowId ?? 0));
  webview.setAttribute('autosize', 'on');
  webview.setAttribute('minwidth', '28');
  webview.setAttribute('minheight', '28');
  webview.setAttribute('maxwidth', '640');
  webview.setAttribute('maxheight', '600');
  webview.setAttribute('partition', `persist:${extensionId}`);
  webview.setAttribute('class', 'arc-ext-popup-webview ignore-react-onclickoutside');
  webview.setAttribute('vivaldi_view_type', 'extension_popup');
  webview.setAttribute('src', popupUrl);

  container.appendChild(webview);
  document.body.appendChild(container);
  clampPopupPosition(container, 360, 480, anchorRect);

  webview.addEventListener('sizechanged', (event) => {
    const w = Math.round(event.newWidth || 0);
    const h = Math.round(event.newHeight || 0);
    if (w < 80 || h < 80) return;
    clampPopupPosition(
      container,
      Math.max(260, Math.min(640, w)),
      Math.max(160, Math.min(600, h)),
      anchorRect
    );
  });
  webview.addEventListener('close', hideExtensionPopup);

  const onMouseDown = (event) => {
    if (container.contains(event.target) || event.target?.closest?.('.arc-ext-icon-btn')) {
      return;
    }
    hideExtensionPopup();
  };
  const onKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      hideExtensionPopup();
    }
  };
  const onBlur = () => {
    const active = document.activeElement;
    if (
      active &&
      active !== webview &&
      !container.contains(active) &&
      active.closest?.('#webview-container')
    ) {
      hideExtensionPopup();
    }
  };

  document.addEventListener('mousedown', onMouseDown, true);
  document.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('blur', onBlur);

  activeCleanup = () => {
    document.removeEventListener('mousedown', onMouseDown, true);
    document.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('blur', onBlur);
  };
}
