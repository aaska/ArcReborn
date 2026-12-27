import { DOM_IDS } from '../constants.js';
import { el } from './dom-utils.js';

let activeCleanup = null;

export function hideContextMenu() {
  if (typeof activeCleanup === 'function') {
    const fn = activeCleanup;
    activeCleanup = null;
    fn();
  }
  const existing = document.getElementById(DOM_IDS.CONTEXT_MENU);
  if (existing) {
    existing.remove();
  }
}

function clampToViewport(menuEl, x, y) {
  const rect = menuEl.getBoundingClientRect();
  const maxX = Math.max(8, window.innerWidth - rect.width - 8);
  const maxY = Math.max(8, window.innerHeight - rect.height - 8);
  menuEl.style.left = `${Math.max(8, Math.min(x, maxX))}px`;
  menuEl.style.top = `${Math.max(8, Math.min(y, maxY))}px`;
}

function positionSubmenu(parentRow, submenuEl) {
  const rect = parentRow.getBoundingClientRect();
  const subRect = submenuEl.getBoundingClientRect();
  const flipLeft = rect.right + subRect.width + 8 > window.innerWidth;
  submenuEl.style.left = flipLeft ? `${-subRect.width + 2}px` : `${rect.width - 2}px`;
  const overflowBottom = rect.top + subRect.height + 8 - window.innerHeight;
  submenuEl.style.top = overflowBottom > 0 ? `${Math.max(-rect.top + 8, -overflowBottom)}px` : '-4px';
}

function buildMenuList(items, isSubmenu = false) {
  const list = el('div', {
    className: isSubmenu ? 'arc-context-submenu' : 'arc-context-menu',
    role: 'menu',
  });

  for (const item of items) {
    if (!item) continue;
    if (item.type === 'separator') {
      list.appendChild(el('div', { className: 'arc-context-sep', role: 'separator' }));
      continue;
    }

    const hasSubmenu = Array.isArray(item.submenu) && item.submenu.length > 0;
    const row = el(
      'button',
      {
        type: 'button',
        className: `arc-context-item${item.danger ? ' is-danger' : ''}${hasSubmenu ? ' has-submenu' : ''}`,
        disabled: Boolean(item.disabled),
        role: 'menuitem',
        onClick: (event) => {
          event.stopPropagation();
          if (item.disabled || hasSubmenu) return;
          hideContextMenu();
          item.onClick?.();
        },
      },
      [
        el('span', { className: 'arc-context-label' }, [item.label]),
        item.shortcut ? el('span', { className: 'arc-context-shortcut' }, [item.shortcut]) : null,
        hasSubmenu ? el('span', { className: 'arc-context-arrow' }, ['›']) : null,
      ]
    );

    if (hasSubmenu) {
      const subEl = buildMenuList(item.submenu, true);
      const wrap = el('div', { className: 'arc-context-row-wrap' }, [row, subEl]);
      wrap.addEventListener('mouseenter', () => {
        wrap.classList.add('is-open');
        positionSubmenu(wrap, subEl);
      });
      wrap.addEventListener('mouseleave', () => wrap.classList.remove('is-open'));
      list.appendChild(wrap);
    } else {
      list.appendChild(row);
    }
  }
  return list;
}

export function showContextMenu(event, items) {
  event.preventDefault();
  event.stopPropagation();
  hideContextMenu();

  const validItems = (Array.isArray(items) ? items : []).filter(Boolean);
  if (validItems.length === 0) return;

  const menuEl = buildMenuList(validItems, false);
  menuEl.id = DOM_IDS.CONTEXT_MENU;
  document.body.appendChild(menuEl);
  clampToViewport(menuEl, event.clientX, event.clientY);

  const onMouseDown = (e) => {
    if (!menuEl.contains(e.target)) hideContextMenu();
  };
  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      hideContextMenu();
    }
  };
  const onDismiss = () => hideContextMenu();

  document.addEventListener('mousedown', onMouseDown, true);
  document.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('blur', onDismiss);
  window.addEventListener('resize', onDismiss);

  activeCleanup = () => {
    document.removeEventListener('mousedown', onMouseDown, true);
    document.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('blur', onDismiss);
    window.removeEventListener('resize', onDismiss);
  };
}
