import {
  ARCHIVE_CHECK_INTERVAL_MS,
  BOOTSTRAP_TIMEOUT_MS,
  DEFAULT_SETTINGS,
  DEFAULT_SPACE_ID,
  DOM_IDS,
  REFRESH_DEBOUNCE_MS,
  STORAGE_KEYS,
} from './constants.js';
import { createActions } from './actions.js';
import {
  activateTab,
  closeTabs,
  createTabInSpace,
  getCurrentWindowId,
  getWorkspaces,
  loadState,
  moveTabToSpace,
  notifyActiveWorkspace,
  onWorkspacesChanged,
  queryWindowTabs,
  saveState,
  subscribeTabCreated,
  subscribeTabEvents,
} from './adapters/vivaldi-adapter.js';
import {
  appendArchiveEntries,
  buildArchiveEntry,
  findStaleTabs,
} from './core/archive-manager.js';
import {
  classifySpaceTabs,
  flattenPinnedItems,
  reconcileBindings,
} from './core/sidebar-model.js';
import {
  clampSidebarWidth,
  isNewBlankTab,
  normalizeWorkspaces,
  parseTabWorkspaceId,
  resolveActiveWorkspaceId,
} from './core/workspace-model.js';
import { createShortcutHandler } from './shortcuts.js';
import { createCommandBar } from './ui/command-bar-view.js';
import { debounce } from './ui/dom-utils.js';
import { applySidebarWidth } from './ui/sidebar-resizer.js';
import { createSidebarView } from './ui/sidebar-view.js';
import { applySpaceTheme } from './ui/theme-manager.js';

function waitForElement(selector, timeoutMs = BOOTSTRAP_TIMEOUT_MS) {
  const existing = document.querySelector(selector);
  if (existing) {
    return Promise.resolve(existing);
  }
  return new Promise((resolve) => {
    const observer = new MutationObserver(() => {
      const found = document.querySelector(selector);
      if (found) {
        clearTimeout(timer);
        observer.disconnect();
        resolve(found);
      }
    });
    const timer = setTimeout(() => {
      observer.disconnect();
      resolve(null);
    }, timeoutMs);
    observer.observe(document.documentElement, { childList: true, subtree: true });
  });
}

function isObjectRecord(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function buildInitialState(windowId, stored, rawWorkspaces) {
  const customSpaces = Array.isArray(stored[STORAGE_KEYS.CUSTOM_SPACES])
    ? stored[STORAGE_KEYS.CUSTOM_SPACES]
    : [];
  const sidebarState = stored[STORAGE_KEYS.SIDEBAR_STATE];
  return {
    windowId,
    tabs: [],
    customSpaces,
    workspaces: normalizeWorkspaces(rawWorkspaces, customSpaces),
    activeSpaceId: DEFAULT_SPACE_ID,
    favorites: Array.isArray(stored[STORAGE_KEYS.FAVORITES]) ? stored[STORAGE_KEYS.FAVORITES] : [],
    pinnedBySpace: isObjectRecord(stored[STORAGE_KEYS.PINNED_BY_SPACE])
      ? stored[STORAGE_KEYS.PINNED_BY_SPACE]
      : {},
    spaceThemes: isObjectRecord(stored[STORAGE_KEYS.SPACE_THEMES])
      ? stored[STORAGE_KEYS.SPACE_THEMES]
      : {},
    archive: Array.isArray(stored[STORAGE_KEYS.ARCHIVE]) ? stored[STORAGE_KEYS.ARCHIVE] : [],
    settings: {
      ...DEFAULT_SETTINGS,
      ...(isObjectRecord(stored[STORAGE_KEYS.SETTINGS]) ? stored[STORAGE_KEYS.SETTINGS] : {}),
    },
    collapsed: Boolean(sidebarState?.collapsed),
    sidebarWidth: clampSidebarWidth(sidebarState?.width),
    bindings: {},
    activityMap: {},
  };
}

async function createController() {
  const [windowId, stored, rawWorkspaces] = await Promise.all([
    getCurrentWindowId(),
    loadState(Object.values(STORAGE_KEYS)),
    getWorkspaces(),
  ]);
  const state = buildInitialState(windowId, stored, rawWorkspaces);
  let pendingRelocateTabId = null;
  let relocateTimer = null;

  const getPinnedTree = (spaceId = state.activeSpaceId) =>
    Array.isArray(state.pinnedBySpace[spaceId]) ? state.pinnedBySpace[spaceId] : [];

  const setPinnedTree = (nextTree, spaceId = state.activeSpaceId) => {
    state.pinnedBySpace = { ...state.pinnedBySpace, [spaceId]: nextTree };
    return saveState({ [STORAGE_KEYS.PINNED_BY_SPACE]: state.pinnedBySpace });
  };

  function syncBodyClasses() {
    document.body.classList.toggle(DOM_IDS.ACTIVE_CLASS, Boolean(state.settings.activeMod));
    document.body.classList.toggle(DOM_IDS.COLLAPSED_CLASS, state.collapsed);
  }

  function render() {
    syncBodyClasses();
    const pinnedTree = getPinnedTree();
    state.bindings = reconcileBindings(state.tabs, state.favorites, state.pinnedBySpace, state.bindings);
    const classified = classifySpaceTabs({
      tabs: state.tabs,
      activeSpaceId: state.activeSpaceId,
      favorites: state.favorites,
      pinnedTree,
      bindings: state.bindings,
    });
    const theme = applySpaceTheme(state.activeSpaceId, state.spaceThemes);
    sidebar.render({
      activeTab: state.tabs.find((tab) => tab.active) ?? null,
      workspaces: state.workspaces,
      activeSpaceId: state.activeSpaceId,
      favoriteEntries: classified.favoriteEntries,
      pinnedTreeWithState: classified.pinnedTreeWithState,
      todayTabs: classified.todayTabs,
      archive: state.archive,
      settings: state.settings,
      themeId: theme.id,
      importStatus: state.importStatus || '',
    });
    return classified;
  }

  async function refreshTabs() {
    state.tabs = await queryWindowTabs(state.windowId);
    const now = Date.now();
    for (const tab of state.tabs) {
      if (tab.active || state.activityMap[tab.id] === undefined) {
        state.activityMap[tab.id] = now;
      }
    }
    if (pendingRelocateTabId === null) {
      state.activeSpaceId = resolveActiveWorkspaceId(state.tabs, state.activeSpaceId);
    }
    render();
  }

  async function handleTabCreated(tab) {
    if (!tab || tab.windowId !== state.windowId || !isNewBlankTab(tab)) {
      return;
    }
    const targetSpaceId = state.activeSpaceId;
    if (parseTabWorkspaceId(tab) === targetSpaceId) {
      return;
    }
    pendingRelocateTabId = tab.id;
    clearTimeout(relocateTimer);
    relocateTimer = setTimeout(() => {
      pendingRelocateTabId = null;
    }, 600);
    try {
      await moveTabToSpace([tab.id], targetSpaceId);
      await notifyActiveWorkspace(state.windowId, targetSpaceId);
      await activateTab(tab.id);
    } finally {
      clearTimeout(relocateTimer);
      pendingRelocateTabId = null;
      await refreshTabs();
    }
  }

  async function archiveTabs(tabsToArchive) {
    if (tabsToArchive.length === 0) {
      return;
    }
    const now = Date.now();
    const entries = tabsToArchive.map((tab) => buildArchiveEntry(tab, parseTabWorkspaceId(tab), now));
    state.archive = appendArchiveEntries(state.archive, entries);
    await saveState({ [STORAGE_KEYS.ARCHIVE]: state.archive });
    await closeTabs(tabsToArchive.map((tab) => tab.id));
    await refreshTabs();
  }

  async function runAutoArchive() {
    const hours = Number(state.settings.archiveHours || 0);
    if (hours <= 0) {
      return;
    }
    const boundIds = new Set(Object.values(state.bindings));
    await archiveTabs(
      findStaleTabs(state.tabs, state.activityMap, boundIds, Date.now(), hours * 3_600_000)
    );
  }

  function updateSettings(partial) {
    state.settings = { ...state.settings, ...partial };
    saveState({ [STORAGE_KEYS.SETTINGS]: state.settings });
    render();
  }

  let commandBar;
  const actions = createActions({
    state,
    getPinnedTree,
    setPinnedTree,
    render,
    refreshTabs,
    syncBodyClasses,
    updateSettings,
    archiveTabs,
    openCommandBar: (initial = '') => commandBar.open(initial),
  });
  const sidebar = createSidebarView(actions);
  commandBar = createCommandBar({
    getContext: () => ({
      tabs: state.tabs,
      favorites: state.favorites,
      pinnedItems: flattenPinnedItems(getPinnedTree()),
      workspaces: state.workspaces,
      activeSpaceId: state.activeSpaceId,
      searchEngineTemplate: state.settings.searchEngineTemplate,
    }),
    onExecute: (item) => {
      if (item.kind === 'open-tab') {
        activateTab(item.tabId);
      } else if (item.kind === 'workspace') {
        actions.onSwitchSpace(item.spaceId);
      } else if (item.url) {
        createTabInSpace(state.windowId, item.url, state.activeSpaceId);
      }
    },
  });
  const handleShortcut = createShortcutHandler({ state, actions, commandBar });

  return {
    state,
    sidebar,
    commandBar,
    refreshTabs,
    runAutoArchive,
    handleTabCreated,
    handleShortcut,
    actions,
  };
}

async function bootstrap() {
  const containerEl = (await waitForElement('#main > .inner')) || (await waitForElement('#main'));
  if (!containerEl || document.getElementById(DOM_IDS.SIDEBAR)) {
    return;
  }
  const controller = await createController();
  document.body.classList.add(DOM_IDS.INSTALLED_CLASS);
  applySidebarWidth(controller.state.sidebarWidth);
  containerEl.appendChild(controller.sidebar.element);
  document.body.appendChild(controller.sidebar.expandHandle);
  document.body.appendChild(controller.sidebar.restoreModBtn);
  document.body.appendChild(controller.commandBar.element);
  document.addEventListener('keydown', controller.handleShortcut, true);

  subscribeTabCreated(controller.handleTabCreated);
  subscribeTabEvents(debounce(controller.refreshTabs, REFRESH_DEBOUNCE_MS));
  onWorkspacesChanged((rawList) => {
    controller.state.workspaces = normalizeWorkspaces(rawList, controller.state.customSpaces);
    controller.refreshTabs();
  });

  await controller.refreshTabs();
  setInterval(controller.runAutoArchive, ARCHIVE_CHECK_INTERVAL_MS);
  globalThis.__arcReborn = controller;
  console.info('[ArcReborn] Mounted successfully (windowId:', controller.state.windowId, ')');
}

if (typeof document !== 'undefined') {
  bootstrap().catch((err) => console.error('[ArcReborn] Bootstrap failed:', err));
}
