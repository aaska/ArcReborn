import { DEFAULT_SIDEBAR_WIDTH, DOM_IDS } from '../constants.js';
import { clampSidebarWidth } from '../core/workspace-model.js';
import { el } from './dom-utils.js';

export function applySidebarWidth(width) {
  const clamped = clampSidebarWidth(width);
  const value = `${clamped}px`;
  const browserEl = document.getElementById('browser');
  if (browserEl?.style) {
    browserEl.style.setProperty('--arc-sidebar-width', value);
  }
  if (document.documentElement?.style) {
    document.documentElement.style.setProperty('--arc-sidebar-width', value);
  }
  return clamped;
}

export function createResizeHandle({ getWidth, onWidthChange, onWidthCommit }) {
  const handle = el('div', {
    className: 'arc-resize-handle',
    role: 'separator',
    'aria-orientation': 'vertical',
    title: 'Drag to resize sidebar (double-click to reset)',
  });

  handle.addEventListener('mousedown', (event) => {
    if (event.button !== 0) {
      return;
    }
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = clampSidebarWidth(getWidth?.());
    let currentWidth = startWidth;
    document.body.classList.add(DOM_IDS.RESIZING_CLASS);

    const onMove = (moveEvent) => {
      currentWidth = applySidebarWidth(startWidth + (moveEvent.clientX - startX));
      onWidthChange?.(currentWidth);
    };

    const onUp = () => {
      document.body.classList.remove(DOM_IDS.RESIZING_CLASS);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      onWidthCommit?.(currentWidth);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  });

  handle.addEventListener('dblclick', (event) => {
    event.preventDefault();
    const resetWidth = applySidebarWidth(DEFAULT_SIDEBAR_WIDTH);
    onWidthCommit?.(resetWidth);
  });

  return handle;
}
