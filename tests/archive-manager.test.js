import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendArchiveEntries,
  buildArchiveEntry,
  findStaleTabs,
  isArchivableTab,
} from '../src/core/archive-manager.js';

test('isArchivableTab protects active, audible, pinned, and bound tabs', () => {
  const bound = new Set([4]);
  assert.equal(isArchivableTab({ id: 1, active: true }, bound), false);
  assert.equal(isArchivableTab({ id: 2, audible: true }, bound), false);
  assert.equal(isArchivableTab({ id: 3, pinned: true }, bound), false);
  assert.equal(isArchivableTab({ id: 4 }, bound), false);
  assert.equal(isArchivableTab({ id: 5, active: false, audible: false }, bound), true);
});

test('findStaleTabs returns only tabs older than timeoutMs and respects disabled timer', () => {
  const now = 10_000_000;
  const hour = 3_600_000;
  const tabs = [
    { id: 1, active: false, url: 'https://stale.example' },
    { id: 2, active: false, url: 'https://fresh.example' },
    { id: 3, active: true, url: 'https://active.example' },
    { id: 4, active: false, url: 'https://bound.example' },
  ];
  const activityMap = {
    1: now - 2 * hour,
    2: now - 0.5 * hour,
    3: now - 5 * hour,
    4: now - 5 * hour,
  };
  const stale = findStaleTabs(tabs, activityMap, new Set([4]), now, hour);
  assert.deepEqual(stale.map((tab) => tab.id), [1]);
  assert.deepEqual(findStaleTabs(tabs, activityMap, new Set([4]), now, 0), []);
});

test('appendArchiveEntries prepends, deduplicates normalized URLs, and caps length', () => {
  const existing = [
    buildArchiveEntry({ id: 1, title: 'Old', url: 'https://old.example/' }, 'default', 100),
    buildArchiveEntry({ id: 2, title: 'Keep', url: 'https://keep.example' }, 'default', 200),
  ];
  const incoming = [
    buildArchiveEntry({ id: 3, title: 'New Old', url: 'https://old.example/#hash' }, 'work', 300),
    buildArchiveEntry({ id: 4, title: 'Fresh', url: 'https://fresh.example' }, 'work', 400),
  ];
  const result = appendArchiveEntries(existing, incoming, 3);
  assert.equal(result.length, 3);
  assert.equal(result[0].title, 'New Old');
  assert.equal(result[1].title, 'Fresh');
  assert.equal(result[2].title, 'Keep');
});
