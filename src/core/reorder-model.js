import {
  findNodeById,
  moveNodeToFolder,
  removeNodeById,
} from './sidebar-model.js';

export function computeChromeTabMoveIndex(draggedIndex, targetIndex, position = 'before') {
  if (
    !Number.isInteger(draggedIndex) ||
    !Number.isInteger(targetIndex) ||
    draggedIndex < 0 ||
    targetIndex < 0 ||
    draggedIndex === targetIndex
  ) {
    return null;
  }
  const nextIndex = draggedIndex < targetIndex
    ? (position === 'before' ? targetIndex - 1 : targetIndex)
    : (position === 'before' ? targetIndex : targetIndex + 1);
  return nextIndex === draggedIndex ? null : nextIndex;
}

export function reorderArrayById(list, draggedId, targetId, position = 'before') {
  if (!Array.isArray(list) || draggedId === targetId) {
    return Array.isArray(list) ? list : [];
  }
  const fromIdx = list.findIndex((item) => item?.id === draggedId);
  const targetIdx = list.findIndex((item) => item?.id === targetId);
  if (fromIdx === -1 || targetIdx === -1) {
    return list;
  }
  const next = list.slice();
  const [moved] = next.splice(fromIdx, 1);
  const adjustedTarget = next.findIndex((item) => item?.id === targetId);
  const insertAt = position === 'after' ? adjustedTarget + 1 : adjustedTarget;
  next.splice(insertAt, 0, moved);
  return next;
}

export function insertNodeRelative(tree, targetId, newNode, position = 'before') {
  if (!Array.isArray(tree)) {
    return [];
  }
  const result = [];
  for (const node of tree) {
    if (node.id === targetId) {
      if (position === 'before') {
        result.push(newNode, node);
      } else {
        result.push(node, newNode);
      }
      continue;
    }
    if (node.type === 'folder') {
      result.push({
        ...node,
        children: insertNodeRelative(node.children, targetId, newNode, position),
      });
    } else {
      result.push(node);
    }
  }
  return result;
}

export function reorderPinnedNode(tree, draggedId, targetId, position = 'before') {
  if (!Array.isArray(tree) || !draggedId || !targetId || draggedId === targetId) {
    return Array.isArray(tree) ? tree : [];
  }
  const dragged = findNodeById(tree, draggedId);
  if (!dragged) {
    return tree;
  }
  if (dragged.type === 'folder' && findNodeById(dragged.children, targetId)) {
    return tree;
  }
  if (position === 'inside') {
    return moveNodeToFolder(tree, draggedId, targetId);
  }
  const pruned = removeNodeById(tree, draggedId);
  return insertNodeRelative(pruned, targetId, dragged, position);
}
