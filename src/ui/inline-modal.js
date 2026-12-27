import { el } from './dom-utils.js';

export function showTextModal({
  title = 'Enter name',
  initialValue = '',
  placeholder = '',
  confirmLabel = 'Save',
}) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) {
        return;
      }
      settled = true;
      overlay.remove();
      resolve(value);
    };

    const input = el('input', {
      type: 'text',
      className: 'arc-modal-input',
      value: initialValue,
      placeholder,
      autocomplete: 'off',
      spellcheck: 'false',
    });

    const submit = () => {
      const trimmed = input.value.trim();
      finish(trimmed || null);
    };

    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        submit();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        finish(null);
      }
    });

    const modal = el('div', { className: 'arc-modal-box', role: 'dialog', 'aria-modal': 'true' }, [
      el('div', { className: 'arc-modal-title' }, [title]),
      input,
      el('div', { className: 'arc-modal-actions' }, [
        el('button', { type: 'button', className: 'arc-pill-btn', onClick: () => finish(null) }, [
          'Cancel',
        ]),
        el(
          'button',
          { type: 'button', className: 'arc-pill-btn is-active', onClick: submit },
          [confirmLabel]
        ),
      ]),
    ]);

    const overlay = el(
      'div',
      {
        className: 'arc-modal-overlay',
        onClick: (event) => {
          if (event.target === overlay) {
            finish(null);
          }
        },
      },
      [modal]
    );

    document.body.appendChild(overlay);
    requestAnimationFrame(() => {
      input.focus();
      input.select();
    });
  });
}
