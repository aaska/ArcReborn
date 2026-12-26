import {
  ARCHIVE_TIMEOUT_OPTIONS,
  DEFAULT_SPACE_ID,
  DOM_IDS,
  SPACE_COLOR_PRESETS,
} from '../constants.js';
import { el, renderFavicon, renderWorkspaceIcon } from './dom-utils.js';
import { parseDragPayload } from './sidebar-favorites.js';

function formatTimeoutLabel(hours) {
  if (hours === 0) {
    return 'Off';
  }
  if (hours < 24) {
    return `${hours}h`;
  }
  return `${Math.round(hours / 24)}d`;
}

export function renderArchiveDrawer(
  archive,
  settings,
  currentThemeId,
  activeSpaceId,
  importStatus,
  actions
) {
  const timeoutRow = el('div', { className: 'arc-timeout-group' });
  for (const hours of ARCHIVE_TIMEOUT_OPTIONS) {
    timeoutRow.appendChild(
      el(
        'button',
        {
          type: 'button',
          className: `arc-pill-btn${settings.archiveHours === hours ? ' is-active' : ''}`,
          onClick: () => actions.onChangeArchiveHours(hours),
        },
        [formatTimeoutLabel(hours)]
      )
    );
  }

  const swatchRow = el('div', { className: 'arc-swatch-row' });
  for (const preset of SPACE_COLOR_PRESETS) {
    swatchRow.appendChild(
      el('button', {
        type: 'button',
        className: `arc-swatch${currentThemeId === preset.id ? ' is-active' : ''}`,
        style: `background-color: ${preset.accent};`,
        title: preset.name,
        onClick: () => actions.onSelectSpaceTheme(preset.id),
      })
    );
  }

  const list = el('div', { className: 'arc-archive-list' });
  if (archive.length === 0) {
    list.appendChild(el('div', { className: 'arc-archive-empty' }, ['Archive is empty.']));
  } else {
    for (const entry of archive.slice(0, 40)) {
      list.appendChild(
        el(
          'button',
          {
            type: 'button',
            className: 'arc-archive-row',
            title: `Restore ${entry.url}`,
            onClick: () => actions.onRestoreArchived(entry),
          },
          [
            renderFavicon(entry),
            el('span', { className: 'arc-item-title' }, [entry.title || entry.url]),
            el('span', { className: 'arc-restore-label' }, ['Restore']),
          ]
        )
      );
    }
  }

  const importInput = el('input', {
    type: 'file',
    accept: '.json,*/*',
    hidden: true,
    onChange: async (event) => {
      const file = event.target?.files?.[0];
      if (!file) {
        return;
      }
      const text = await file.text();
      await actions.onImportSpaces?.(text);
      event.target.value = '';
    },
  });

  const isCustomSpace = activeSpaceId && activeSpaceId !== DEFAULT_SPACE_ID;
  return el('div', { id: DOM_IDS.ARCHIVE_DRAWER, className: 'arc-archive-drawer' }, [
    el('div', { className: 'arc-drawer-section' }, [
      el('div', { className: 'arc-drawer-title' }, ['Import Spaces (Dia / Arc)']),
      importInput,
      el(
        'button',
        {
          type: 'button',
          className: 'arc-import-btn',
          onClick: () => importInput.click(),
        },
        ['Import Dia / Arc JSON']
      ),
      importStatus
        ? el('div', { className: 'arc-import-status' }, [importStatus])
        : null,
    ]),
    el('div', { className: 'arc-drawer-section' }, [
      el('div', { className: 'arc-archive-header' }, [
        el('div', { className: 'arc-drawer-title' }, ['Space Color']),
        isCustomSpace
          ? el(
              'button',
              {
                type: 'button',
                className: 'arc-text-btn',
                title: 'Delete current Space',
                onClick: () => actions.onDeleteSpace(activeSpaceId),
              },
              ['Delete Space']
            )
          : null,
      ]),
      swatchRow,
    ]),
    el('div', { className: 'arc-drawer-section' }, [
      el('div', { className: 'arc-drawer-title' }, ['Auto-Archive After']),
      timeoutRow,
    ]),
    el('div', { className: 'arc-drawer-section arc-archive-header' }, [
      el('span', { className: 'arc-drawer-title' }, [`Archived Tabs (${archive.length})`]),
      archive.length > 0
        ? el(
            'button',
            {
              type: 'button',
              className: 'arc-text-btn',
              onClick: () => actions.onClearArchive(),
            },
            ['Clear All']
          )
        : null,
    ]),
    list,
  ]);
}

export function renderSpacesBar(workspaces, activeSpaceId, actions) {
  const strip = el('div', { className: 'arc-spaces-strip' });
  for (const ws of workspaces) {
    const btn = el(
      'button',
      {
        type: 'button',
        className: `arc-space-btn${ws.id === activeSpaceId ? ' is-active' : ''}`,
        title: `Switch to ${ws.name} (drop tabs here to move)`,
        onClick: () => actions.onSwitchSpace(ws.id),
        onDragOver: (event) => {
          event.preventDefault();
          event.stopPropagation();
          btn.classList.add('is-drop-target');
        },
        onDragLeave: () => btn.classList.remove('is-drop-target'),
        onDrop: (event) => {
          event.preventDefault();
          event.stopPropagation();
          btn.classList.remove('is-drop-target');
          const payload = parseDragPayload(event);
          if (payload?.kind === 'tab' && payload.tabId !== undefined) {
            actions.onMoveTabToSpace?.(payload.tabId, ws.id);
          } else if (payload?.kind === 'pinned-node' && payload.nodeId) {
            actions.onMovePinnedToSpace?.(payload.nodeId, ws.id);
          }
        },
      },
      [renderWorkspaceIcon(ws)]
    );
    strip.appendChild(btn);
  }
  strip.appendChild(
    el(
      'button',
      {
        type: 'button',
        className: 'arc-space-btn arc-space-add',
        title: 'Create New Space',
        onClick: () => actions.onCreateSpace(),
      },
      ['+']
    )
  );
  return el('div', { className: 'arc-bottom-bar' }, [
    strip,
    el(
      'button',
      {
        type: 'button',
        className: 'arc-icon-btn arc-mod-toggle',
        title: 'Switch to Native Vivaldi UI (Alt+Shift+A)',
        onClick: () => actions.onToggleMod(),
      },
      ['⇄']
    ),
  ]);
}
