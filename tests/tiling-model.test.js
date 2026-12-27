import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTileUpdates,
  buildUntileUpdates,
  groupTodayEntries,
  parseTabTiling,
  stripTilingFromVivExtData,
} from '../src/core/tiling-model.js';

test('parseTabTiling handles JSON string, object, missing, and malformed values', () => {
  const tile = parseTabTiling({
    vivExtData: JSON.stringify({
      workspaceId: 42,
      tiling: { id: 'tile-1', layout: 'row', type: 'selection', index: 1 },
    }),
  });
  assert.deepEqual(tile, { id: 'tile-1', layout: 'row', type: 'selection', index: 1 });
  assert.equal(parseTabTiling({ vivExtData: { tiling: { id: 't2' } } }).layout, 'row');
  assert.equal(parseTabTiling({ vivExtData: '{"workspaceId":42}' }), null);
  assert.equal(parseTabTiling({ vivExtData: '{bad-json' }), null);
  assert.equal(parseTabTiling({}), null);
});

test('groupTodayEntries groups 2+ tiled tabs sorted by index and keeps lone tiles single', () => {
  const tabs = [
    { id: 1, title: 'Solo A' },
    { id: 2, title: 'Right', vivExtData: { tiling: { id: 'g1', index: 1 } } },
    { id: 3, title: 'Lone Tile', vivExtData: { tiling: { id: 'g2', index: 0 } } },
    { id: 4, title: 'Left', vivExtData: { tiling: { id: 'g1', index: 0 } } },
  ];
  const entries = groupTodayEntries(tabs);
  assert.equal(entries.length, 3);
  assert.equal(entries[0].kind, 'single');
  assert.equal(entries[0].tab.id, 1);
  assert.equal(entries[1].kind, 'tile-group');
  assert.deepEqual(entries[1].tabs.map((t) => t.id), [4, 2]);
  assert.equal(entries[2].kind, 'single');
  assert.equal(entries[2].tab.id, 3);
});

test('buildTileUpdates uses row for 2-3 tabs, grid for 4+, and preserves workspaceId', () => {
  const twoTabs = [
    { id: 10, vivExtData: '{"workspaceId":99}' },
    { id: 11, vivExtData: '{"workspaceId":99}' },
  ];
  const rowUpdates = buildTileUpdates(twoTabs, 'fixed-id');
  assert.equal(rowUpdates.length, 2);
  const firstExt = JSON.parse(rowUpdates[0].vivExtData);
  assert.equal(firstExt.workspaceId, 99);
  assert.deepEqual(firstExt.tiling, { layout: 'row', type: 'selection', id: 'fixed-id', index: 0 });

  const fourTabs = [1, 2, 3, 4].map((id) => ({ id, vivExtData: '{}' }));
  const gridUpdates = buildTileUpdates(fourTabs);
  assert.equal(JSON.parse(gridUpdates[0].vivExtData).tiling.layout, 'grid');
  assert.equal(buildTileUpdates([{ id: 1 }]).length, 0);
});

test('buildUntileUpdates sets tiling: null while keeping workspaceId intact', () => {
  const raw = '{"workspaceId":77,"tiling":{"id":"g1","layout":"row","index":0}}';
  const stripped = stripTilingFromVivExtData(raw);
  assert.deepEqual(JSON.parse(stripped), { workspaceId: 77, tiling: null });
  assert.equal(parseTabTiling({ vivExtData: stripped }), null);
  const updates = buildUntileUpdates([{ id: 10, vivExtData: raw }]);
  assert.equal(updates.length, 1);
  assert.deepEqual(JSON.parse(updates[0].vivExtData), { workspaceId: 77, tiling: null });
});
