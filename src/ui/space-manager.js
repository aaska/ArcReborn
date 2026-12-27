import { DEFAULT_SPACE_ID } from '../constants.js';
import { el, renderWorkspaceIcon } from './dom-utils.js';
import { showTextModal } from './inline-modal.js';

const SPACE_EMOJI_CHOICES = Object.freeze([
  '✦', '💼', '🏠', '🧠', '🎬', '💶', '🚂', '🪐', '🚀', '⚡',
  '📚', '🎨', '🎵', '🎮', '🛒', '💬', '🔧', '🌍', '⭐', '❤️',
]);

let editingIconSpaceId = null;

function buildIconEditor(ws, actions) {
  const customInput = el('input', {
    type: 'text',
    className: 'arc-inline-input',
    placeholder: 'Emoji or 1-2 chars',
    value: ws.iconType === 'svg' ? '' : (ws.icon || ''),
    maxlength: '4',
  });
  const applyCustom = () => {
    const val = customInput.value.trim();
    if (!val) return;
    editingIconSpaceId = null;
    actions.onUpdateSpaceIcon?.(ws.id, val);
  };
  customInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      applyCustom();
    }
  });
  const grid = el('div', { className: 'arc-emoji-picker' });
  for (const emoji of SPACE_EMOJI_CHOICES) {
    grid.appendChild(
      el(
        'button',
        {
          type: 'button',
          className: `arc-emoji-btn${ws.icon === emoji ? ' is-active' : ''}`,
          onClick: () => {
            editingIconSpaceId = null;
            actions.onUpdateSpaceIcon?.(ws.id, emoji);
          },
        },
        [emoji]
      )
    );
  }
  return el('div', { className: 'arc-space-icon-editor' }, [
    grid,
    el('div', { className: 'arc-space-mgr-input-row' }, [
      customInput,
      el('button', { type: 'button', className: 'arc-pill-btn is-active', onClick: applyCustom }, ['Set']),
    ]),
  ]);
}

function buildCreateForm(actions, autoFocusCreate) {
  let selectedIcon = '';
  const nameInput = el('input', {
    type: 'text',
    className: 'arc-inline-input',
    placeholder: 'New space name...',
    autocomplete: 'off',
    spellcheck: 'false',
  });
  const emojiButtons = [];
  const emojiRow = el('div', { className: 'arc-emoji-picker' });
  for (const emoji of SPACE_EMOJI_CHOICES.slice(0, 10)) {
    const btn = el(
      'button',
      {
        type: 'button',
        className: 'arc-emoji-btn',
        title: `Use ${emoji}`,
        onClick: () => {
          selectedIcon = selectedIcon === emoji ? '' : emoji;
          for (const item of emojiButtons) {
            item.btn.classList.toggle('is-active', item.emoji === selectedIcon);
          }
        },
      },
      [emoji]
    );
    emojiButtons.push({ emoji, btn });
    emojiRow.appendChild(btn);
  }
  const submit = () => {
    const name = nameInput.value.trim();
    if (!name) return nameInput.focus();
    nameInput.value = '';
    actions.onCreateSpace?.(name, selectedIcon);
  };
  nameInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      submit();
    }
  });
  if (autoFocusCreate) requestAnimationFrame(() => nameInput.focus());
  return el('div', { className: 'arc-space-mgr-form' }, [
    el('div', { className: 'arc-space-mgr-input-row' }, [
      nameInput,
      el('button', { type: 'button', className: 'arc-pill-btn is-active', onClick: submit }, ['Add']),
    ]),
    emojiRow,
  ]);
}

export function renderSpaceManager(workspaces, activeSpaceId, actions, autoFocusCreate = false) {
  const list = el('div', { className: 'arc-space-mgr-list' });
  const nonDefaultIndices = workspaces
    .map((ws, idx) => (ws.id !== DEFAULT_SPACE_ID && !ws.isDefault ? idx : -1))
    .filter((idx) => idx !== -1);
  const firstMovable = nonDefaultIndices[0] ?? -1;
  const lastMovable = nonDefaultIndices[nonDefaultIndices.length - 1] ?? -1;

  workspaces.forEach((ws, idx) => {
    const isDefault = ws.id === DEFAULT_SPACE_ID || ws.isDefault;
    const isEditingIcon = editingIconSpaceId === ws.id;
    list.appendChild(
      el('div', { className: `arc-space-mgr-row${ws.id === activeSpaceId ? ' is-active' : ''}` }, [
        el(
          'button',
          {
            type: 'button',
            className: 'arc-space-icon-btn',
            title: 'Change Space icon',
            onClick: (event) => {
              event.stopPropagation();
              editingIconSpaceId = isEditingIcon ? null : ws.id;
              actions.onRequestRender?.();
            },
          },
          [renderWorkspaceIcon(ws)]
        ),
        el(
          'button',
          {
            type: 'button',
            className: 'arc-space-mgr-switch',
            title: `Switch to ${ws.name}`,
            onClick: () => actions.onSwitchSpace?.(ws.id),
          },
          [el('span', { className: 'arc-item-title' }, [ws.name])]
        ),
        !isDefault
          ? el('div', { className: 'arc-space-mgr-actions' }, [
              el(
                'button',
                {
                  type: 'button',
                  className: 'arc-icon-btn',
                  title: 'Move left / earlier',
                  disabled: idx <= firstMovable,
                  onClick: () => actions.onMoveSpace?.(ws.id, -1),
                },
                ['↑']
              ),
              el(
                'button',
                {
                  type: 'button',
                  className: 'arc-icon-btn',
                  title: 'Move right / later',
                  disabled: idx >= lastMovable,
                  onClick: () => actions.onMoveSpace?.(ws.id, 1),
                },
                ['↓']
              ),
              el(
                'button',
                {
                  type: 'button',
                  className: 'arc-icon-btn',
                  title: `Rename ${ws.name}`,
                  onClick: async () => {
                    const nextName = await showTextModal({
                      title: 'Rename Space',
                      initialValue: ws.name,
                      placeholder: 'Space name',
                      confirmLabel: 'Rename',
                    });
                    if (nextName) actions.onRenameSpace?.(ws.id, nextName);
                  },
                },
                ['✎']
              ),
              el(
                'button',
                {
                  type: 'button',
                  className: 'arc-icon-btn',
                  title: `Delete ${ws.name}`,
                  onClick: () => actions.onDeleteSpace?.(ws.id),
                },
                ['×']
              ),
            ])
          : null,
      ])
    );
    if (isEditingIcon) {
      list.appendChild(buildIconEditor(ws, actions));
    }
  });

  return el('div', { className: 'arc-drawer-section' }, [
    el('div', { className: 'arc-drawer-title' }, [`Spaces (${workspaces.length})`]),
    buildCreateForm(actions, autoFocusCreate),
    list,
  ]);
}
