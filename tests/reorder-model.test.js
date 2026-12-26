import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeChromeTabMoveIndex,
  insertNodeRelative,
  reorderArrayById,
  reorderPinnedNode,
} from '../src/core/reorder-model.js';

test('computeChromeTabMoveIndex calculates exact move indices and skips no-ops', () => {
  // Moving down
  assert.equal(computeChromeTabMoveIndex(1, 4, 'before'), 3);
  assert.equal(computeChromeTabMoveIndex(1, 4, 'after'), 4);
  assert.equal(computeChromeTabMoveIndex(1, 2, 'before'), null);
  // Moving up
  assert.equal(computeChromeTabMoveIndex(4, 1, 'before'), 1);
  assert.equal(computeChromeTabMoveIndex(4, 1, 'after'), 2);
  assert.equal(computeChromeTabMoveIndex(2, 1, 'after'), null);
  // Invalid / same
  assert.equal(computeChromeTabMoveIndex(2, 2, 'before'), null);
  assert.equal(computeChromeTabMoveIndex(-1, 2, 'before'), null);
});

test('reorderArrayById reorders Favorites left and right cleanly', () => {
  const list = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  assert.deepEqual(
    reorderArrayById(list, 'c', 'a', 'before').map((x) => x.id),
    ['c', 'a', 'b']
  );
  assert.deepEqual(
    reorderArrayById(list, 'a', 'b', 'after').map((x) => x.id),
    ['b', 'a', 'c']
  );
  assert.equal(reorderArrayById(list, 'x', 'a', 'before'), list);
  assert.equal(reorderArrayById(list, 'a', 'a', 'before'), list);
});

test('insertNodeRelative inserts before and after nested nodes', () => {
  const tree = [
    {
      id: 'fld',
      type: 'folder',
      children: [
        { id: 'p1', type: 'item' },
        { id: 'p2', type: 'item' },
      ],
    },
  ];
  const after = insertNodeRelative(tree, 'p1', { id: 'p3', type: 'item' }, 'after');
  assert.deepEqual(after[0].children.map((n) => n.id), ['p1', 'p3', 'p2']);

  const before = insertNodeRelative(tree, 'p2', { id: 'p4', type: 'item' }, 'before');
  assert.deepEqual(before[0].children.map((n) => n.id), ['p1', 'p4', 'p2']);
});

test('reorderPinnedNode supports before, after, inside, and cycle protection', () => {
  const tree = [
    { id: 'a', type: 'item' },
    {
      id: 'f1',
      type: 'folder',
      collapsed: false,
      children: [{ id: 'child', type: 'item' }],
    },
    { id: 'b', type: 'item' },
  ];

  // Reorder sibling up
  const up = reorderPinnedNode(tree, 'b', 'a', 'before');
  assert.deepEqual(up.map((n) => n.id), ['b', 'a', 'f1']);

  // Drop item inside folder
  const inside = reorderPinnedNode(tree, 'b', 'f1', 'inside');
  assert.deepEqual(inside[1].children.map((n) => n.id), ['child', 'b']);

  // Drag child out before root item
  const out = reorderPinnedNode(tree, 'child', 'a', 'before');
  assert.deepEqual(out.map((n) => n.id), ['child', 'a', 'f1', 'b']);

  // Moving folder into its own descendant must be ignored
  const guarded = reorderPinnedNode(tree, 'f1', 'child', 'inside');
  assert.deepEqual(guarded, tree);
});
