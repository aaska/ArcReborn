import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SIDEBAR_WIDTH,
  DEFAULT_SPACE_ID,
  MAX_SIDEBAR_WIDTH,
  MIN_SIDEBAR_WIDTH,
  SPACE_COLOR_PRESETS,
} from '../src/constants.js';
import {
  applyWorkspaceMetadata,
  clampSidebarWidth,
  getSpaceTheme,
  isNewBlankTab,
  normalizeWorkspaces,
  parseTabWorkspaceId,
  reorderWorkspaces,
  resolveActiveWorkspaceId,
  serializeVivExtData,
  toVivaldiCreateWorkspaceId,
  toVivaldiMoveWorkspaceId,
} from '../src/core/workspace-model.js';

test('parseTabWorkspaceId handles string, numeric, object, missing, and malformed values', () => {
  assert.equal(parseTabWorkspaceId({ vivExtData: '{"workspaceId":"ws-work"}' }), 'ws-work');
  assert.equal(parseTabWorkspaceId({ vivExtData: '{"workspaceId":1735249000123}' }), '1735249000123');
  assert.equal(parseTabWorkspaceId({ vivExtData: { workspaceId: 42 } }), '42');
  assert.equal(parseTabWorkspaceId({ vivExtData: { workspaceId: 'ws-dev' } }), 'ws-dev');
  assert.equal(parseTabWorkspaceId({}), DEFAULT_SPACE_ID);
  assert.equal(parseTabWorkspaceId({ vivExtData: '' }), DEFAULT_SPACE_ID);
  assert.equal(parseTabWorkspaceId({ vivExtData: '{not-valid-json' }), DEFAULT_SPACE_ID);
  assert.equal(parseTabWorkspaceId({ vivExtData: '{"other":1}' }), DEFAULT_SPACE_ID);
});

test('serializeVivExtData preserves unrelated properties, uses numeric IDs, and removes default', () => {
  const merged = JSON.parse(
    serializeVivExtData('{"group":"abc"}', { workspaceId: 'ws-1' })
  );
  assert.deepEqual(merged, { group: 'abc', workspaceId: 'ws-1' });

  const numeric = JSON.parse(
    serializeVivExtData('{}', { workspaceId: '1735249000123' })
  );
  assert.strictEqual(numeric.workspaceId, 1735249000123);

  const backToDefault = JSON.parse(
    serializeVivExtData('{"group":"abc","workspaceId":"ws-1"}', { workspaceId: DEFAULT_SPACE_ID })
  );
  assert.deepEqual(backToDefault, { group: 'abc' });
});

test('normalizeWorkspaces merges native and custom workspaces and deduplicates IDs', () => {
  const result = normalizeWorkspaces(
    [
      { id: 1001, name: 'Work', emoji: '💼' },
      { id: '1001', name: 'Duplicate Work' },
      { name: 'Missing ID' },
    ],
    [
      { id: '1001', name: 'Duplicate Custom' },
      { id: 'life', name: 'Personal' },
    ]
  );
  assert.equal(result.length, 3);
  assert.equal(result[0].id, DEFAULT_SPACE_ID);
  assert.equal(result[1].id, '1001');
  assert.equal(result[1].icon, '💼');
  assert.equal(result[1].iconType, 'text');
  assert.equal(result[1].svgMarkup, '');
  assert.equal(result[2].name, 'Personal');
  assert.equal(result[2].icon, 'P');
});

test('normalizeWorkspaces classifies inline SVG workspace icons safely', () => {
  const svg = '<svg viewBox="0 0 16 16"><path d="M1 1h14v14H1z"/></svg>';
  const result = normalizeWorkspaces([
    { id: 2002, name: 'Design', icon: svg },
    { id: 2003, name: 'Home', emoji: '🏠', icon: svg },
  ]);
  assert.equal(result[1].iconType, 'svg');
  assert.equal(result[1].svgMarkup, svg);
  assert.equal(result[1].icon, 'D');
  assert.equal(result[2].iconType, 'text');
  assert.equal(result[2].icon, '🏠');
  assert.equal(result[2].svgMarkup, '');
});

test('clampSidebarWidth bounds widths safely and handles non-numeric input', () => {
  assert.equal(clampSidebarWidth(100), MIN_SIDEBAR_WIDTH);
  assert.equal(clampSidebarWidth(900), MAX_SIDEBAR_WIDTH);
  assert.equal(clampSidebarWidth(280), 280);
  assert.equal(clampSidebarWidth(NaN), DEFAULT_SIDEBAR_WIDTH);
});

test('resolveActiveWorkspaceId returns active tab workspace or fallback', () => {
  const tabs = [
    { id: 1, active: false, vivExtData: '{"workspaceId":"ws-a"}' },
    { id: 2, active: true, vivExtData: '{"workspaceId":1735249000123}' },
  ];
  assert.equal(resolveActiveWorkspaceId(tabs, 'fallback'), '1735249000123');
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

test('toVivaldiMoveWorkspaceId and toVivaldiCreateWorkspaceId map default and numeric IDs', () => {
  assert.equal(toVivaldiMoveWorkspaceId(DEFAULT_SPACE_ID), 'window');
  assert.equal(toVivaldiMoveWorkspaceId(''), 'window');
  assert.strictEqual(toVivaldiMoveWorkspaceId('1735249000123'), 1735249000123);
  assert.equal(toVivaldiMoveWorkspaceId('custom'), 'custom');

  assert.strictEqual(toVivaldiCreateWorkspaceId(DEFAULT_SPACE_ID), 0);
  assert.strictEqual(toVivaldiCreateWorkspaceId('1735249000123'), 1735249000123);
  assert.equal(toVivaldiCreateWorkspaceId('custom'), undefined);
});

test('isNewBlankTab detects empty, about:blank, and Vivaldi/Chrome startpages', () => {
  assert.equal(isNewBlankTab({ url: '' }), true);
  assert.equal(isNewBlankTab({ pendingUrl: 'about:blank' }), true);
  assert.equal(isNewBlankTab({ url: 'vivaldi://newtab/' }), true);
  assert.equal(isNewBlankTab({ url: 'chrome://newtab' }), true);
  assert.equal(isNewBlankTab({ url: 'chrome://vivaldi-webui/startpage?section=Speed-dials' }), true);
  assert.equal(isNewBlankTab({ url: 'https://github.com' }), false);
});

test('reorderWorkspaces moves non-default spaces within bounds and keeps Default fixed', () => {
  const list = [
    { id: 'default', name: 'Default', isDefault: true },
    { id: 'a', name: 'Work', isDefault: false },
    { id: 'b', name: 'Home', isDefault: false },
    { id: 'c', name: 'Travel', isDefault: false },
  ];
  assert.deepEqual(reorderWorkspaces(list, 'c', -1).map((w) => w.id), ['default', 'a', 'c', 'b']);
  assert.deepEqual(reorderWorkspaces(list, 'a', 1).map((w) => w.id), ['default', 'b', 'a', 'c']);
  assert.equal(reorderWorkspaces(list, 'default', 1), list);
  assert.equal(reorderWorkspaces(list, 'a', -1), list);
  assert.equal(reorderWorkspaces(list, 'c', 1), list);
});

test('applyWorkspaceMetadata applies icon/name overrides and saved order', () => {
  const base = [
    { id: 'default', name: 'Default', icon: '✦', iconType: 'text', svgMarkup: '', isDefault: true },
    { id: 'a', name: 'Work', icon: 'W', iconType: 'text', svgMarkup: '', isDefault: false },
    { id: 'b', name: 'Home', icon: 'H', iconType: 'text', svgMarkup: '', isDefault: false },
    { id: 'c', name: 'New', icon: 'N', iconType: 'text', svgMarkup: '', isDefault: false },
  ];
  const result = applyWorkspaceMetadata(base, {
    order: ['b', 'a'],
    overrides: {
      a: { name: 'Office', icon: '💼', iconType: 'text', svgMarkup: '' },
    },
  });
  assert.deepEqual(result.map((w) => w.id), ['default', 'b', 'a', 'c']);
  assert.equal(result[2].name, 'Office');
  assert.equal(result[2].icon, '💼');
});
