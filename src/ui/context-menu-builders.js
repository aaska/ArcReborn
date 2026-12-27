import { DEFAULT_SPACE_ID } from '../constants.js';
import { parseTabTiling } from '../core/tiling-model.js';

export function collectFolders(tree, depth = 0) {
  const result = [];
  for (const node of Array.isArray(tree) ? tree : []) {
    if (!node || node.type !== 'folder') continue;
    result.push({ id: node.id, title: node.title, depth });
    result.push(...collectFolders(node.children, depth + 1));
  }
  return result;
}

function buildMoveToSpaceSubmenu(workspaces, currentSpaceId, onSelect) {
  return (Array.isArray(workspaces) ? workspaces : [])
    .filter((ws) => ws && ws.id !== currentSpaceId)
    .map((ws) => ({
      label: ws.iconType === 'svg' ? ws.name : `${ws.icon || '•'} ${ws.name}`,
      onClick: () => onSelect(ws.id),
    }));
}

function buildMoveToFolderSubmenu(tree, actions, onSelectFolder, onNewFolder) {
  const folders = collectFolders(tree).map((f) => ({
    label: `${'  '.repeat(f.depth)}📁 ${f.title}`,
    onClick: () => onSelectFolder(f.id),
  }));
  return [
    { label: 'Pinned Root', onClick: () => onSelectFolder(null) },
    ...folders,
    { type: 'separator' },
    { label: '+ New Folder...', onClick: () => onNewFolder() },
  ];
}

export function buildTodayTabMenu(tab, ctx, actions) {
  const tiling = parseTabTiling(tab);
  const spaceItems = buildMoveToSpaceSubmenu(ctx.workspaces, ctx.activeSpaceId, (wsId) =>
    actions.onMoveTabToSpace?.(tab.id, wsId)
  );
  const folderItems = buildMoveToFolderSubmenu(
    ctx.pinnedTree,
    actions,
    (folderId) => actions.onPinTab?.(tab.id, folderId),
    () => actions.onCreateFolder?.()
  );
  const muted = Boolean(tab?.mutedInfo?.muted);
  return [
    { label: 'Pin to Space', onClick: () => actions.onPinTab?.(tab.id) },
    { label: 'Add to Favorites', onClick: () => actions.onAddFavoriteFromTab?.(tab.id) },
    { type: 'separator' },
    tiling
      ? { label: 'Untile Tabs', onClick: () => actions.onUntileGroupByTab?.(tab.id) }
      : {
          label: 'Open as Split (Right)',
          disabled: Boolean(tab.active),
          onClick: () => actions.onOpenAsSplit?.({ kind: 'tab', tabId: tab.id }, 'right'),
        },
    !tiling
      ? {
          label: 'Open as Split (Left)',
          disabled: Boolean(tab.active),
          onClick: () => actions.onOpenAsSplit?.({ kind: 'tab', tabId: tab.id }, 'left'),
        }
      : null,
    { label: 'Duplicate', onClick: () => actions.onDuplicateTab?.({ tabId: tab.id, url: tab.url }) },
    { type: 'separator' },
    spaceItems.length > 0 ? { label: 'Move to Space', submenu: spaceItems } : null,
    { label: 'Move to Folder', submenu: folderItems },
    { type: 'separator' },
    { label: 'Copy Link', disabled: !tab.url, onClick: () => actions.onCopyUrl?.(tab.url) },
    { label: 'Edit URL...', onClick: () => actions.onEditTabUrl?.(tab) },
    { label: muted ? 'Unmute Site' : 'Mute Site', onClick: () => actions.onToggleMuteTab?.(tab.id) },
    { type: 'separator' },
    { label: 'Close', danger: true, onClick: () => actions.onCloseTab?.(tab.id) },
    { label: 'Close Other Tabs', onClick: () => actions.onCloseOtherTabs?.(tab.id) },
    { label: 'Close Tabs Below', onClick: () => actions.onCloseTabsBelow?.(tab.id) },
  ];
}

export function buildPinnedItemMenu(item, ctx, actions) {
  const liveTab = item.liveTab;
  const tiling = liveTab ? parseTabTiling(liveTab) : null;
  const spaceItems = buildMoveToSpaceSubmenu(ctx.workspaces, ctx.activeSpaceId, (wsId) =>
    actions.onMovePinnedToSpace?.(item.id, wsId)
  );
  const folderItems = buildMoveToFolderSubmenu(
    ctx.pinnedTree,
    actions,
    (folderId) => actions.onDropIntoFolder?.({ kind: 'pinned-node', nodeId: item.id }, folderId),
    () => actions.onCreateFolder?.()
  );
  const muted = Boolean(liveTab?.mutedInfo?.muted);
  return [
    tiling
      ? { label: 'Untile Tabs', onClick: () => actions.onUntileGroupByTab?.(liveTab.id) }
      : {
          label: 'Open as Split',
          disabled: Boolean(liveTab?.active),
          onClick: () => actions.onOpenAsSplit?.({ kind: 'pinned-node', nodeId: item.id }, 'right'),
        },
    {
      label: 'Duplicate',
      onClick: () => actions.onDuplicateTab?.({ tabId: liveTab?.id, url: item.url }),
    },
    {
      label: 'Add to Favorites',
      onClick: () => actions.onAddFavoriteFromItem?.(item),
    },
    { type: 'separator' },
    spaceItems.length > 0 ? { label: 'Move to Space', submenu: spaceItems } : null,
    { label: 'Move to Folder', submenu: folderItems },
    { type: 'separator' },
    { label: 'Copy Link', disabled: !item.url, onClick: () => actions.onCopyUrl?.(item.url) },
    { label: 'Rename...', onClick: () => actions.onRenamePinnedNode?.(item) },
    { label: 'Edit URL...', onClick: () => actions.onEditPinnedUrl?.(item) },
    liveTab
      ? { label: muted ? 'Unmute Site' : 'Mute Site', onClick: () => actions.onToggleMuteTab?.(liveTab.id) }
      : null,
    { type: 'separator' },
    liveTab ? { label: 'Unload (Reset URL)', onClick: () => actions.onUnloadPinned?.(item) } : null,
    { label: 'Unpin', danger: true, onClick: () => actions.onDeleteNode?.(item.id) },
  ];
}

export function buildFolderMenu(folder, ctx, actions) {
  const spaceItems = buildMoveToSpaceSubmenu(ctx.workspaces, ctx.activeSpaceId, (wsId) =>
    actions.onMovePinnedToSpace?.(folder.id, wsId)
  );
  return [
    { label: 'New Subfolder...', onClick: () => actions.onCreateSubfolder?.(folder.id) },
    { label: 'Rename...', onClick: () => actions.onRenameFolder?.(folder) },
    spaceItems.length > 0 ? { label: 'Move to Space', submenu: spaceItems } : null,
    { type: 'separator' },
    { label: 'Delete Folder', danger: true, onClick: () => actions.onDeleteNode?.(folder.id) },
  ];
}

export function buildFavoriteMenu(fav, actions) {
  const liveTab = fav.liveTab;
  return [
    {
      label: 'Open as Split',
      disabled: Boolean(liveTab?.active),
      onClick: () => actions.onOpenAsSplit?.({ kind: 'favorite', itemId: fav.id }, 'right'),
    },
    { label: 'Copy Link', disabled: !fav.url, onClick: () => actions.onCopyUrl?.(fav.url) },
    { label: 'Edit URL...', onClick: () => actions.onEditFavoriteUrl?.(fav) },
    liveTab ? { label: 'Unload Tab', onClick: () => actions.onRemoveOrUnloadFavorite?.(fav) } : null,
    { type: 'separator' },
    { label: 'Remove Favorite', danger: true, onClick: () => actions.onDeleteFavorite?.(fav.id) },
  ];
}

export function buildExtensionMenu(ext, actions) {
  return [
    { label: `Open ${ext.name}`, onClick: () => actions.onTriggerExtension?.(ext) },
    ext.optionsUrl
      ? { label: 'Extension Options...', onClick: () => actions.onOpenExtensionOptions?.(ext) }
      : null,
    { type: 'separator' },
    { label: 'Manage Extensions...', onClick: () => actions.onOpenExtensionsPage?.() },
  ];
}

export function buildSpaceMenu(ws, actions) {
  const isDefault = ws.id === DEFAULT_SPACE_ID || ws.isDefault;
  return [
    { label: 'Save Space Layout...', onClick: () => actions.onSaveSpaceLayout?.(ws.id) },
    { label: 'Export Space JSON', onClick: () => actions.onExportSpaceLayout?.(ws.id) },
    { label: 'Export All Spaces JSON', onClick: () => actions.onExportAllSpaces?.() },
    { type: 'separator' },
    { label: 'Manage Spaces...', onClick: () => actions.onOpenSpaceManager?.() },
    !isDefault ? { label: 'Rename Space...', onClick: () => actions.onPromptRenameSpace?.(ws) } : null,
    !isDefault ? { label: 'Delete Space', danger: true, onClick: () => actions.onDeleteSpace?.(ws.id) } : null,
  ];
}
