function isEditableTarget(target) {
  const tag = target?.tagName?.toLowerCase();
  return tag === 'input' || tag === 'textarea' || Boolean(target?.isContentEditable);
}

export function createShortcutHandler({ state, actions, commandBar }) {
  return function handleShortcut(event) {
    const mod = event.metaKey || event.ctrlKey;
    const code = event.code;
    const digitMatch = /^Digit([1-9])$/.exec(code || '');
    if (event.altKey && event.shiftKey && code === 'KeyA') {
      event.preventDefault();
      actions.onToggleMod();
    } else if ((event.altKey && event.shiftKey && code === 'KeyS') || (mod && event.shiftKey && code === 'KeyS')) {
      event.preventDefault();
      actions.onToggleCollapse();
    } else if (mod && event.shiftKey && code === 'KeyK') {
      event.preventDefault();
      commandBar.open('');
    } else if (mod && !event.shiftKey && code === 'KeyS' && !isEditableTarget(event.target)) {
      event.preventDefault();
      actions.onToggleCollapse();
    } else if (event.ctrlKey && !event.metaKey && digitMatch) {
      const target = state.workspaces[Number(digitMatch[1]) - 1];
      if (target) {
        event.preventDefault();
        actions.onSwitchSpace(target.id);
      }
    }
  };
}
