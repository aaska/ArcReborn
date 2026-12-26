import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mergeImportIntoState,
  parseArcSidebarJson,
  parseDiaBookmarksJson,
  parseImportPayload,
} from '../src/core/import-parser.js';

const SAMPLE_DIA_BOOKMARKS = {
  roots: {
    bookmark_bar: {
      children: [
        {
          type: 'folder',
          name: 'Favorites',
          children: [
            { type: 'url', name: 'Mail', url: 'https://mail.google.com/' },
            { type: 'url', name: 'Calendar', url: 'https://calendar.google.com' },
          ],
        },
        {
          type: 'folder',
          name: 'Work',
          children: [
            {
              type: 'folder',
              name: 'Docs',
              children: [
                { type: 'url', name: 'API Spec', url: 'https://docs.example.com/api' },
              ],
            },
            { type: 'url', name: 'GitHub', url: 'https://github.com' },
          ],
        },
      ],
    },
    other: { children: [] },
  },
};

const SAMPLE_ARC_SIDEBAR = {
  sidebar: {
    containers: [
      { global: {} },
      {
        topAppsContainerIDs: [{ default: true }, 'fav-container'],
        items: [
          'fav-container',
          { id: 'fav-container', data: { itemContainer: {} }, childrenIds: ['fav-1'] },
          'fav-1',
          { id: 'fav-1', title: 'Notion', data: { tab: { savedURL: 'https://notion.so' } } },
          'pin-container',
          { id: 'pin-container', data: { itemContainer: {} }, childrenIds: ['fld-1', 'split-1'] },
          'fld-1',
          { id: 'fld-1', title: 'Design', data: { list: {} }, childrenIds: ['tab-1'] },
          'tab-1',
          { id: 'tab-1', data: { tab: { savedTitle: 'Figma', savedURL: 'https://figma.com' } } },
          'split-1',
          { id: 'split-1', data: { splitView: {} }, childrenIds: ['tab-2'] },
          'tab-2',
          { id: 'tab-2', title: 'Linear', data: { tab: { savedURL: 'https://linear.app' } } },
        ],
        spaces: [
          'space-1',
          {
            id: 'space-1',
            title: 'Videos',
            containerIDs: ['unpinned', 'u1', 'pinned', 'pin-container'],
            customInfo: { iconType: { emoji_v2: '🎬' } },
          },
          'space-2',
          {
            id: 'space-2',
            title: 'Noé',
            containerIDs: ['pinned', 'missing-container'],
            customInfo: { iconType: { icon: 'planet' } },
          },
        ],
      },
    ],
  },
};

test('parseDiaBookmarksJson extracts Favorites and nested Space folders', () => {
  const bundle = parseDiaBookmarksJson(SAMPLE_DIA_BOOKMARKS);
  assert.equal(bundle.source, 'dia');
  assert.equal(bundle.favorites.length, 2);
  assert.equal(bundle.spaces.length, 1);
  assert.equal(bundle.spaces[0].name, 'Work');
  assert.equal(bundle.spaces[0].pinnedTree[0].type, 'folder');
  assert.equal(bundle.spaces[0].pinnedTree[0].title, 'Docs');
  assert.equal(bundle.spaces[0].pinnedTree[0].children[0].url, 'https://docs.example.com/api');
  assert.equal(bundle.spaces[0].pinnedTree[1].url, 'https://github.com');
});

test('parseArcSidebarJson extracts paired spaces, emojis, favorites, folders, and splitViews', () => {
  const bundle = parseArcSidebarJson(SAMPLE_ARC_SIDEBAR);
  assert.equal(bundle.source, 'arc');
  assert.equal(bundle.favorites.length, 1);
  assert.equal(bundle.favorites[0].url, 'https://notion.so');
  assert.equal(bundle.spaces.length, 2);
  assert.equal(bundle.spaces[0].icon, '🎬');
  assert.equal(bundle.spaces[0].pinnedTree.length, 2);
  assert.equal(bundle.spaces[0].pinnedTree[0].children[0].title, 'Figma');
  assert.equal(bundle.spaces[0].pinnedTree[1].url, 'https://linear.app');
  assert.equal(bundle.spaces[1].icon, '🪐');
});

test('parseImportPayload auto-detects formats and rejects invalid input', () => {
  assert.equal(parseImportPayload(JSON.stringify(SAMPLE_DIA_BOOKMARKS)).source, 'dia');
  assert.equal(parseImportPayload(JSON.stringify(SAMPLE_ARC_SIDEBAR)).source, 'arc');
  assert.equal(
    parseImportPayload({ version: 1, favorites: [], spaces: [] }).source,
    'bundle'
  );
  assert.throws(() => parseImportPayload({ hello: 'world' }), /Unrecognized JSON format/);
  assert.throws(() => parseImportPayload('not-json'));
});

test('mergeImportIntoState adds spaces/favorites/pins and is idempotent on re-import', () => {
  const diaBundle = parseDiaBookmarksJson(SAMPLE_DIA_BOOKMARKS);
  const first = mergeImportIntoState({
    bundle: diaBundle,
    existingWorkspaces: [{ id: 'default', name: 'Default', icon: '✦', isDefault: true }],
    existingCustomSpaces: [],
    existingFavorites: [],
    existingPinnedBySpace: {},
    existingSpaceThemes: {},
    nowMs: 1700000000000,
  });
  assert.equal(first.summary.spacesAdded, 1);
  assert.equal(first.summary.favoritesAdded, 2);
  assert.equal(first.summary.itemsAdded, 2);

  const second = mergeImportIntoState({
    bundle: diaBundle,
    existingWorkspaces: first.workspaces,
    existingCustomSpaces: first.customSpaces,
    existingFavorites: first.favorites,
    existingPinnedBySpace: first.pinnedBySpace,
    existingSpaceThemes: first.spaceThemes,
    nowMs: 1700000005000,
  });
  assert.equal(second.summary.spacesAdded, 0);
  assert.equal(second.summary.spacesMerged, 1);
  assert.equal(second.summary.favoritesAdded, 0);
  assert.equal(second.summary.itemsAdded, 0);
  assert.equal(second.customSpaces.length, 1);
  assert.equal(second.favorites.length, 2);
});
