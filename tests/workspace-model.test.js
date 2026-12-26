import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SPACE_ID, SPACE_COLOR_PRESETS } from '../src/constants.js';
import {
  getSpaceTheme,
  normalizeWorkspaces,
  parseTabWorkspaceId,
  resolveActiveWorkspaceId,
  serializeVivExtData,
} from '../src/core/workspace-model.js';

test('parseTabWorkspaceId handles valid JSON, object, missing, and malformed values', () => {
  assert.equal(parseTabWorkspaceId({ vivExtData: '{"workspaceId":"ws-work"}' }), 'ws-work');
  assert.equal(parseTabWorkspaceId({ vivExtData: { workspaceId: 'ws-dev' } }), 'ws-dev');
  assert.equal(parseTabWorkspaceId({}), DEFAULT_SPACE_ID);
  assert.equal(parseTabWorkspaceId({ vivExtData: '' }), DEFAULT_SPACE_ID);
  assert.equal(parseTabWorkspaceId({ vivExtData: '{not-valid-json' }), DEFAULT_SPACE_ID);
  assert.equal(parseTabWorkspaceId({ vivExtData: '{"other":1}' }), DEFAULT_SPACE_ID);
});

test('serializeVivExtData preserves unrelated properties and removes default workspaceId', () => {
  const merged = JSON.parse(
    serializeVivExtData('{"group":"abc"}', { workspaceId: 'ws-1' })
  );
  assert.deepEqual(merged, { group: 'abc', workspaceId: 'ws-1' });

  const backToDefault = JSON.parse(
    serializeVivExtData('{"group":"abc","workspaceId":"ws-1"}', { workspaceId: DEFAULT_SPACE_ID })
  );
  assert.deepEqual(backToDefault, { group: 'abc' });
});

test('normalizeWorkspaces prepends default space and deduplicates IDs', () => {
  const result = normalizeWorkspaces([
    { id: 'work', name: 'Work', emoji: '💼' },
    { id: 'work', name: 'Duplicate Work' },
    { id: 'life', name: 'Personal' },
    { name: 'Missing ID' },
  ]);
  assert.equal(result.length, 3);
  assert.equal(result[0].id, DEFAULT_SPACE_ID);
  assert.equal(result[1].icon, '💼');
  assert.equal(result[2].name, 'Personal');
  assert.equal(result[2].icon, 'P');
});

test('resolveActiveWorkspaceId returns active tab workspace or fallback', () => {
  const tabs = [
    { id: 1, active: false, vivExtData: '{"workspaceId":"ws-a"}' },
    { id: 2, active: true, vivExtData: '{"workspaceId":"ws-b"}' },
  ];
  assert.equal(resolveActiveWorkspaceId(tabs, 'fallback'), 'ws-b');
  assert.equal(resolveActiveWorkspaceId([], 'fallback'), 'fallback');
  assert.equal(resolveActiveWorkspaceId([{ id: 1, active: false }], 'ws-x'), 'ws-x');
});

test('getSpaceTheme uses custom theme preset or deterministic fallback', () => {
  assert.equal(getSpaceTheme(DEFAULT_SPACE_ID, {}).id, SPACE_COLOR_PRESETS[0].id);
  assert.equal(getSpaceTheme('work', { work: 'forest' }).id, 'forest');
  assert.equal(
    getSpaceTheme('work', { work: 'unknown' }).id,
    getSpaceTheme('work', {}).id
  );
});
