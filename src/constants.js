export const DEFAULT_SPACE_ID = 'default';

export const DEFAULT_SPACE_ENTRY = Object.freeze({
  id: DEFAULT_SPACE_ID,
  name: 'Default',
  icon: '✦',
  iconType: 'text',
  svgMarkup: '',
  isDefault: true,
});

export const STORAGE_KEYS = Object.freeze({
  FAVORITES: 'arcreborn_favorites',
  PINNED_BY_SPACE: 'arcreborn_pinned_by_space',
  SPACE_THEMES: 'arcreborn_space_themes',
  SPACE_META: 'arcreborn_space_meta',
  SPACE_SNAPSHOTS: 'arcreborn_space_snapshots',
  ARCHIVE: 'arcreborn_archive',
  SETTINGS: 'arcreborn_settings',
  SIDEBAR_STATE: 'arcreborn_sidebar_state',
  CUSTOM_SPACES: 'arcreborn_custom_spaces',
});

export const DEFAULT_ARCHIVE_HOURS = 12;
export const ARCHIVE_CHECK_INTERVAL_MS = 5 * 60 * 1000;
export const ARCHIVE_TIMEOUT_OPTIONS = Object.freeze([12, 24, 168, 720, 0]);
export const MAX_ARCHIVE_ITEMS = 200;
export const DEFAULT_SEARCH_ENGINE_TEMPLATE = 'https://www.google.com/search?q=%s';
export const DEFAULT_START_URL = 'vivaldi://newtab';
export const BOOTSTRAP_TIMEOUT_MS = 15000;
export const REFRESH_DEBOUNCE_MS = 40;
export const DEFAULT_SIDEBAR_WIDTH = 248;
export const MIN_SIDEBAR_WIDTH = 180;
export const MAX_SIDEBAR_WIDTH = 480;

export const SPACE_COLOR_PRESETS = Object.freeze([
  Object.freeze({
    id: 'midnight',
    name: 'Midnight',
    sidebarBg: '#1c1c2e',
    sidebarFg: '#f0f0f7',
    accent: '#7c8cff',
    border: 'rgba(255, 255, 255, 0.1)',
    surfaceHover: 'rgba(255, 255, 255, 0.08)',
  }),
  Object.freeze({
    id: 'ocean',
    name: 'Ocean',
    sidebarBg: '#142636',
    sidebarFg: '#e8f4fc',
    accent: '#48b5ff',
    border: 'rgba(130, 205, 255, 0.14)',
    surfaceHover: 'rgba(130, 205, 255, 0.1)',
  }),
  Object.freeze({
    id: 'forest',
    name: 'Forest',
    sidebarBg: '#172923',
    sidebarFg: '#e8f5ee',
    accent: '#54d18e',
    border: 'rgba(130, 230, 175, 0.14)',
    surfaceHover: 'rgba(130, 230, 175, 0.1)',
  }),
  Object.freeze({
    id: 'terracotta',
    name: 'Terracotta',
    sidebarBg: '#2e1d1a',
    sidebarFg: '#faece9',
    accent: '#f08265',
    border: 'rgba(255, 170, 145, 0.14)',
    surfaceHover: 'rgba(255, 170, 145, 0.1)',
  }),
  Object.freeze({
    id: 'plum',
    name: 'Plum',
    sidebarBg: '#291b2f',
    sidebarFg: '#f5ebf8',
    accent: '#c77dff',
    border: 'rgba(215, 160, 255, 0.14)',
    surfaceHover: 'rgba(215, 160, 255, 0.1)',
  }),
  Object.freeze({
    id: 'slate',
    name: 'Slate',
    sidebarBg: '#20242a',
    sidebarFg: '#eef1f5',
    accent: '#94a3b8',
    border: 'rgba(255, 255, 255, 0.1)',
    surfaceHover: 'rgba(255, 255, 255, 0.08)',
  }),
  Object.freeze({
    id: 'rose',
    name: 'Rose',
    sidebarBg: '#2d1b24',
    sidebarFg: '#faeef3',
    accent: '#f472b6',
    border: 'rgba(255, 155, 205, 0.14)',
    surfaceHover: 'rgba(255, 155, 205, 0.1)',
  }),
  Object.freeze({
    id: 'amber',
    name: 'Amber',
    sidebarBg: '#2b2316',
    sidebarFg: '#fbf3e4',
    accent: '#f5b942',
    border: 'rgba(255, 210, 115, 0.14)',
    surfaceHover: 'rgba(255, 210, 115, 0.1)',
  }),
]);

export const DOM_IDS = Object.freeze({
  SIDEBAR: 'arcreborn-sidebar',
  COMMAND_BAR: 'arcreborn-command-bar',
  ARCHIVE_DRAWER: 'arcreborn-archive-drawer',
  EXPAND_HANDLE: 'arcreborn-expand-handle',
  RESTORE_MOD_BTN: 'arcreborn-restore-mod-btn',
  CONTEXT_MENU: 'arcreborn-context-menu',
  WEBVIEW_DROP: 'arcreborn-webview-drop',
  EXT_POPUP: 'arcreborn-ext-popup',
  INSTALLED_CLASS: 'arcreborn-installed',
  ACTIVE_CLASS: 'arcreborn-active',
  COLLAPSED_CLASS: 'arcreborn-collapsed',
  RESIZING_CLASS: 'arcreborn-resizing',
  DRAGGING_TAB_CLASS: 'arcreborn-dragging-tab',
});

export const PATCH_MARKERS = Object.freeze({
  START: '<!-- ARC_REBORN_START -->',
  END: '<!-- ARC_REBORN_END -->',
});

export const VIVALDI_PREF_KEYS = Object.freeze({
  WORKSPACES_LIST: 'vivaldi.workspaces.list',
  WORKSPACES_ENABLED: 'vivaldi.workspaces.enabled',
});

export const DEFAULT_SETTINGS = Object.freeze({
  archiveHours: DEFAULT_ARCHIVE_HOURS,
  searchEngineTemplate: DEFAULT_SEARCH_ENGINE_TEMPLATE,
  activeMod: true,
});
