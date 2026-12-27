import test from 'node:test';
import assert from 'node:assert/strict';
import {
  captureSpaceLayout,
  countSnapshotStats,
  exportSpaceBundle,
} from '../src/core/layout-snapshot.js';
import { parseImportPayload } from '../src/core/import-parser.js';

test('captureSpaceLayout deep-clones pinnedTree and captures Today tabs with tiling', () => {
  const pinnedTree = [
    {
      id: 'f1',
      type: 'folder',
      title: 'Docs',
      collapsed: true,
      children: [{ id: 'p1', type: 'item', title: 'API', url: 'https://api.example.com' }],
    },
  ];
  const todayTabs = [
    {
      id: 1,
      title: 'Left',
      url: 'https://left.example.com',
      vivExtData: { workspaceId: 10, tiling: { id: 'g1', layout: 'row', index: 0 } },
    },
    {
      id: 2,
      title: 'Right',
      url: 'https://right.example.com',
      vivExtData: { workspaceId: 10, tiling: { id: 'g1', layout: 'row', index: 1 } },
    },
  ];
  const snap = captureSpaceLayout({
    space: { id: '10', name: 'Work', icon: '💼' },
    pinnedTree,
    todayTabs,
    themeId: 'ocean',
    name: 'Morning Setup',
    savedAt: 1700000000000,
  });

  // Mutating original tree must not mutate snapshot
  pinnedTree[0].title = 'Changed';
  assert.equal(snap.pinnedTree[0].title, 'Docs');
  assert.equal(snap.pinnedTree[0].collapsed, true);
  assert.equal(snap.openTabs.length, 2);
  assert.equal(snap.openTabs[0].tileGroupId, 'g1');
  assert.equal(snap.openTabs[1].tileIndex, 1);
  assert.deepEqual(countSnapshotStats(snap), { folders: 1, pins: 1, openTabs: 2 });
});

test('exportSpaceBundle produces valid version 1 ArcReborn bundle', () => {
  const bundle = exportSpaceBundle({
    space: { id: '10', name: 'Work', icon: '💼' },
    pinnedTree: [{ id: 'p1', type: 'item', title: 'GitHub', url: 'https://github.com' }],
    favorites: [{ title: 'Mail', url: 'https://mail.google.com' }],
    themeId: 'midnight',
  });
  const parsed = parseImportPayload(JSON.stringify(bundle));
  assert.equal(parsed.version, 1);
  assert.equal(parsed.spaces.length, 1);
  assert.equal(parsed.spaces[0].name, 'Work');
  assert.equal(parsed.favorites.length, 1);
});
