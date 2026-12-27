import { DOM_IDS } from '../constants.js';
import { el, formatDisplayDomain } from './dom-utils.js';
import { renderExtensionsPanel } from './extensions-panel.js';
import { createResizeHandle } from './sidebar-resizer.js';
import {
  renderFavoritesSection,
  renderPinnedSection,
  renderTodaySection,
} from './sidebar-sections.js';
import { renderArchiveDrawer, renderSpacesBar } from './sidebar-footer.js';

export function createSidebarView(actions) {
  let drawerOpen = false;
  let extensionsOpen = false;
  let focusCreateSpace = false;
  const sidebarEl = el('aside', {
    id: DOM_IDS.SIDEBAR,
    className: 'arc-sidebar',
    'aria-label': 'ArcReborn Sidebar',
  });

  const resizeHandle = createResizeHandle({
    getWidth: () => actions.getSidebarWidth?.() ?? sidebarEl.getBoundingClientRect().width,
    onWidthCommit: (width) => actions.onResizeSidebar?.(width),
  });

  const expandHandle = el(
    'button',
    {
      id: DOM_IDS.EXPAND_HANDLE,
      type: 'button',
      className: 'arc-expand-handle',
      title: 'Expand ArcReborn Sidebar (Alt+Shift+S)',
      'aria-label': 'Expand ArcReborn Sidebar',
      onClick: () => actions.onToggleCollapse(),
    },
    ['⟩']
  );

  const restoreModBtn = el(
    'button',
    {
      id: DOM_IDS.RESTORE_MOD_BTN,
      type: 'button',
      className: 'arc-restore-mod-btn',
      title: 'Switch back to ArcReborn Sidebar (Alt+Shift+A)',
      'aria-label': 'Switch back to ArcReborn Sidebar',
      onClick: () => actions.onToggleMod(),
    },
    ['Arc ⇄']
  );

  function renderTopBar(activeTab) {
    const urlText = activeTab?.url || '';
    const display = formatDisplayDomain(urlText);
    return el('div', { className: 'arc-topbar' }, [
      el(
        'button',
        {
          type: 'button',
          className: 'arc-url-pill',
          title: urlText || 'Open Command Bar (Cmd+Shift+K)',
          onClick: () => actions.onOpenCommandBar(urlText),
        },
        [
          el('span', { className: 'arc-url-text' }, [display]),
          urlText
            ? el(
                'span',
                {
                  className: 'arc-copy-btn',
                  title: 'Copy URL',
                  onClick: (event) => {
                    event.stopPropagation();
                    actions.onCopyUrl(urlText);
                  },
                },
                ['⧉']
              )
            : null,
        ]
      ),
      el(
        'button',
        {
          type: 'button',
          className: `arc-icon-btn${extensionsOpen ? ' is-active' : ''}`,
          title: 'Extensions',
          onClick: () => {
            extensionsOpen = !extensionsOpen;
            if (extensionsOpen) drawerOpen = false;
            actions.onToggleExtensionsPanel?.(extensionsOpen);
          },
        },
        ['🧩']
      ),
      el(
        'button',
        {
          type: 'button',
          className: `arc-icon-btn${drawerOpen ? ' is-active' : ''}`,
          title: 'Archive & Space Settings',
          onClick: () => {
            drawerOpen = !drawerOpen;
            if (drawerOpen) extensionsOpen = false;
            actions.onRequestRender();
          },
        },
        ['◫']
      ),
      el(
        'button',
        {
          type: 'button',
          className: 'arc-icon-btn',
          title: 'Collapse Sidebar (Alt+Shift+S)',
          onClick: () => actions.onToggleCollapse(),
        },
        ['⟨']
      ),
    ]);
  }

  function render(vm) {
    const prevScrollEl = sidebarEl.querySelector('.arc-scroll-area');
    const prevScrollTop = prevScrollEl ? prevScrollEl.scrollTop : 0;

    const activeSpace = vm.workspaces.find((ws) => ws.id === vm.activeSpaceId);
    const menuCtx = {
      workspaces: vm.workspaces,
      activeSpaceId: vm.activeSpaceId,
      pinnedTree: vm.pinnedTreeWithState,
      allSpaceTabs: vm.allSpaceTabs,
    };
    const scrollArea = el('div', { className: 'arc-scroll-area' }, [
      renderFavoritesSection(vm.favoriteEntries, actions),
      renderPinnedSection(activeSpace?.name || 'Pinned', vm.pinnedTreeWithState, actions, menuCtx),
      renderTodaySection(vm.todayTabs, actions, menuCtx),
    ]);

    const children = [
      renderTopBar(vm.activeTab),
      scrollArea,
      extensionsOpen ? renderExtensionsPanel(vm.extensions, actions) : null,
      drawerOpen
        ? renderArchiveDrawer({
            archive: vm.archive,
            settings: vm.settings,
            currentThemeId: vm.themeId,
            workspaces: vm.workspaces,
            activeSpaceId: vm.activeSpaceId,
            spaceSnapshots: vm.spaceSnapshots,
            importStatus: vm.importStatus,
            autoFocusCreate: focusCreateSpace,
            actions,
          })
        : null,
      renderSpacesBar(vm.workspaces, vm.activeSpaceId, actions),
      resizeHandle,
    ].filter(Boolean);
    sidebarEl.replaceChildren(...children);
    focusCreateSpace = false;
    scrollArea.scrollTop = prevScrollTop;
  }

  return {
    element: sidebarEl,
    expandHandle,
    restoreModBtn,
    render,
    openSpaceManager: () => {
      extensionsOpen = false;
      drawerOpen = true;
      focusCreateSpace = true;
    },
    setDrawerOpen: (next) => {
      drawerOpen = Boolean(next);
    },
  };
}
