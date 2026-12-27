import { DEFAULT_SPACE_ID } from '../constants.js';
import { el, renderWorkspaceIcon } from './dom-utils.js';
import { showTextModal } from './inline-modal.js';

const SPACE_EMOJI_CHOICES = Object.freeze([
  '✦',
  '💼',
  '🏠',
  '🧠',
  '🎬',
  '💶',
  '🚂',
  '🪐',
  '🚀',
  '⚡',
]);

export function renderSpaceManager(workspaces, activeSpaceId, actions, autoFocusCreate = false) {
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
  for (const emoji of SPACE_EMOJI_CHOICES) {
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

  const submitCreate = () => {
    const name = nameInput.value.trim();
    if (!name) {
      nameInput.focus();
      return;
    }
    nameInput.value = '';
    actions.onCreateSpace?.(name, selectedIcon);
  };

  nameInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      submitCreate();
    }
  });

  const form = el('div', { className: 'arc-space-mgr-form' }, [
    el('div', { className: 'arc-space-mgr-input-row' }, [
      nameInput,
      el(
        'button',
        {
          type: 'button',
          className: 'arc-pill-btn is-active',
          onClick: submitCreate,
        },
        ['Add']
      ),
    ]),
    emojiRow,
  ]);

  const list = el('div', { className: 'arc-space-mgr-list' });
  for (const ws of workspaces) {
    const isDefault = ws.id === DEFAULT_SPACE_ID || ws.isDefault;
    list.appendChild(
      el('div', { className: `arc-space-mgr-row${ws.id === activeSpaceId ? ' is-active' : ''}` }, [
        el(
          'button',
          {
            type: 'button',
            className: 'arc-space-mgr-switch',
            title: `Switch to ${ws.name}`,
            onClick: () => actions.onSwitchSpace?.(ws.id),
          },
          [
            el('span', { className: 'arc-space-mgr-icon' }, [renderWorkspaceIcon(ws)]),
            el('span', { className: 'arc-item-title' }, [ws.name]),
          ]
        ),
        !isDefault
          ? el('div', { className: 'arc-space-mgr-actions' }, [
              el(
                'button',
                {
                  type: 'button',
                  className: 'arc-icon-btn',
                  title: `Rename ${ws.name}`,
                  onClick: async (event) => {
                    event.stopPropagation();
                    const nextName = await showTextModal({
                      title: 'Rename Space',
                      initialValue: ws.name,
                      placeholder: 'Space name',
                      confirmLabel: 'Rename',
                    });
                    if (nextName) {
                      actions.onRenameSpace?.(ws.id, nextName);
                    }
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
                  onClick: (event) => {
                    event.stopPropagation();
                    actions.onDeleteSpace?.(ws.id);
                  },
                },
                ['×']
              ),
            ])
          : null,
      ])
    );
  }

  if (autoFocusCreate) {
    requestAnimationFrame(() => nameInput.focus());
  }

  return el('div', { className: 'arc-drawer-section' }, [
    el('div', { className: 'arc-drawer-title' }, [`Spaces (${workspaces.length})`]),
    form,
    list,
  ]);
}
