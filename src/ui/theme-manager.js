import { getSpaceTheme } from '../core/workspace-model.js';

export function applySpaceTheme(spaceId, customThemes = {}) {
  const theme = getSpaceTheme(spaceId, customThemes);
  const root = document.getElementById('browser') || document.documentElement;
  if (!root?.style) {
    return theme;
  }
  root.style.setProperty('--arc-sidebar-bg', theme.sidebarBg);
  root.style.setProperty('--arc-sidebar-fg', theme.sidebarFg);
  root.style.setProperty('--arc-accent', theme.accent);
  root.style.setProperty('--arc-border', theme.border);
  root.style.setProperty('--arc-surface-hover', theme.surfaceHover);
  root.dataset.arcrebornTheme = theme.id;
  return theme;
}
