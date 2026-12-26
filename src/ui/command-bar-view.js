import { DOM_IDS } from '../constants.js';
import { rankCommandResults } from '../core/command-search.js';
import { el, renderFavicon } from './dom-utils.js';

const KIND_LABELS = Object.freeze({
  'open-tab': 'Switch',
  favorite: 'Favorite',
  pinned: 'Pinned',
  workspace: 'Space',
  navigate: 'Open URL',
  search: 'Search',
});

export function createCommandBar({ getContext, onExecute }) {
  let isOpen = false;
  let results = [];
  let selectedIndex = 0;

  const inputEl = el('input', {
    className: 'arc-cmd-input',
    type: 'text',
    placeholder: 'Search tabs, spaces, URLs, or type a web query...',
    autocomplete: 'off',
    spellcheck: 'false',
  });
  const listEl = el('div', { className: 'arc-cmd-list', role: 'listbox' });
  const modalEl = el('div', { className: 'arc-cmd-modal' }, [
    el('div', { className: 'arc-cmd-input-row' }, [
      el('span', { className: 'arc-cmd-icon', 'aria-hidden': 'true' }, ['⌘']),
      inputEl,
    ]),
    listEl,
    el('div', { className: 'arc-cmd-footer' }, [
      el('span', {}, ['↑↓ Navigate']),
      el('span', {}, ['↵ Open']),
      el('span', {}, ['Esc Close']),
    ]),
  ]);
  const overlayEl = el(
    'div',
    {
      id: DOM_IDS.COMMAND_BAR,
      className: 'arc-cmd-overlay',
      hidden: true,
      onClick: (event) => {
        if (event.target === overlayEl) {
          close();
        }
      },
    },
    [modalEl]
  );

  function renderResults() {
    listEl.replaceChildren();
    if (results.length === 0) {
      listEl.appendChild(
        el('div', { className: 'arc-cmd-empty' }, ['No matching tabs or spaces.'])
      );
      return;
    }
    results.forEach((item, index) => {
      const iconNode = item.kind === 'workspace'
        ? el('span', { className: 'arc-cmd-ws-icon' }, [item.icon || '•'])
        : renderFavicon(item, '↗');
      const row = el(
        'button',
        {
          type: 'button',
          className: `arc-cmd-row${index === selectedIndex ? ' is-selected' : ''}`,
          role: 'option',
          'aria-selected': index === selectedIndex ? 'true' : 'false',
          onMouseEnter: () => {
            selectedIndex = index;
            updateSelectionClasses();
          },
          onClick: () => runSelection(item),
        },
        [
          iconNode,
          el('div', { className: 'arc-cmd-text' }, [
            el('div', { className: 'arc-cmd-title' }, [item.title]),
            el('div', { className: 'arc-cmd-subtitle' }, [item.subtitle]),
          ]),
          el('span', { className: 'arc-cmd-badge' }, [KIND_LABELS[item.kind] || 'Open']),
        ]
      );
      listEl.appendChild(row);
    });
  }

  function updateSelectionClasses() {
    const rows = listEl.querySelectorAll('.arc-cmd-row');
    rows.forEach((row, index) => {
      row.classList.toggle('is-selected', index === selectedIndex);
      row.setAttribute('aria-selected', index === selectedIndex ? 'true' : 'false');
    });
  }

  function recompute() {
    const ctx = getContext();
    results = rankCommandResults({
      query: inputEl.value,
      tabs: ctx.tabs,
      favorites: ctx.favorites,
      pinnedItems: ctx.pinnedItems,
      workspaces: ctx.workspaces,
      activeSpaceId: ctx.activeSpaceId,
      searchEngineTemplate: ctx.searchEngineTemplate,
    });
    selectedIndex = 0;
    renderResults();
  }

  function runSelection(item) {
    if (!item) {
      return;
    }
    close();
    onExecute(item);
  }

  function handleKeydown(event) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      selectedIndex = results.length ? (selectedIndex + 1) % results.length : 0;
      updateSelectionClasses();
      listEl.children[selectedIndex]?.scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      selectedIndex = results.length
        ? (selectedIndex - 1 + results.length) % results.length
        : 0;
      updateSelectionClasses();
      listEl.children[selectedIndex]?.scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'Enter') {
      event.preventDefault();
      runSelection(results[selectedIndex]);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      close();
    }
  }

  inputEl.addEventListener('input', recompute);
  inputEl.addEventListener('keydown', handleKeydown);

  function open(initialValue = '') {
    isOpen = true;
    overlayEl.hidden = false;
    inputEl.value = initialValue;
    recompute();
    requestAnimationFrame(() => {
      inputEl.focus();
      inputEl.select();
    });
  }

  function close() {
    isOpen = false;
    overlayEl.hidden = true;
  }

  return {
    element: overlayEl,
    open,
    close,
    isOpen: () => isOpen,
  };
}
