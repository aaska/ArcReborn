import { DOM_IDS } from '../constants.js';
import { el, formatDisplayDomain } from './dom-utils.js';
import {
  renderFavoritesSection,
  renderPinnedSection,
  renderTodaySection,
} from './sidebar-sections.js';
import { renderArchiveDrawer, renderSpacesBar } from './sidebar-footer.js';

export function createSidebarView(actions) {
  let drawerOpen = false;
  const sidebarEl = el('aside', {
    id: DOM_IDS.SIDEBAR,
    className: 'arc-sidebar',
    'aria-label': 'ArcReborn Sidebar',
  });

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
          className: `arc-icon-btn${drawerOpen ? ' is-active' : ''}`,
          title: 'Archive & Space Settings',
          onClick: () => {
            drawerOpen = !drawerOpen;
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
          title: 'Collapse Sidebar (Cmd+S)',
          onClick: () => actions.onToggleCollapse(),
        },
        ['⟨']
      ),
    ]);
  }

  function render(vm) {
    const activeSpace = vm.workspaces.find((ws) => ws.id === vm.activeSpaceId);
    const scrollArea = el('div', { className: 'arc-scroll-area' }, [
      renderFavoritesSection(vm.favoriteEntries, actions),
      renderPinnedSection(activeSpace?.name || 'Pinned', vm.pinnedTreeWithState, actions),
      renderTodaySection(vm.todayTabs, actions),
    ]);

    sidebarEl.replaceChildren(
      renderTopBar(vm.activeTab),
      scrollArea,
      drawerOpen
        ? renderArchiveDrawer(vm.archive, vm.settings, vm.themeId, actions)
        : null,
      renderSpacesBar(vm.workspaces, vm.activeSpaceId, actions)
    );
  }

  return {
    element: sidebarEl,
    render,
    setDrawerOpen: (next) => {
      drawerOpen = Boolean(next);
    },
  };
}
