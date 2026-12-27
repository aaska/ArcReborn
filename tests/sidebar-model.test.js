import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifySpaceTabs,
  createFolderNode,
  createPinnedItemNode,
  flattenPinnedItems,
  insertNode,
  moveNodeToFolder,
  normalizeUrl,
  reconcileBindings,
  removeNodeById,
  toggleFolderCollapsed,
  updateNodeUrl,
} from '../src/core/sidebar-model.js';

test('normalizeUrl strips hash fragments, trailing slashes, and leading www.', () => {
  assert.equal(normalizeUrl('https://example.com/docs/#intro'), 'https://example.com/docs');
  assert.equal(normalizeUrl('https://example.com/'), 'https://example.com');
  assert.equal(normalizeUrl('https://notion.so/'), normalizeUrl('https://www.notion.so/#top'));
  assert.equal(normalizeUrl('https://example.com/search?q=1'), 'https://example.com/search?q=1');
  assert.equal(normalizeUrl(''), '');
});

test('nested folder tree insert, toggle, move, flatten, and remove work cleanly', () => {
  const folderA = createFolderNode('Design');
  const folderB = createFolderNode('Research');
  const item = createPinnedItemNode('Figma', 'https://figma.com');

  let tree = insertNode([], null, folderA);
  tree = insertNode(tree, null, folderB);
  tree = insertNode(tree, folderA.id, item);

  assert.equal(flattenPinnedItems(tree).length, 1);
  tree = toggleFolderCollapsed(tree, folderA.id);
  assert.equal(tree[0].collapsed, true);

  // Moving folderA into itself or descendant is ignored cleanly
  const movedToChild = moveNodeToFolder(tree, folderA.id, item.id);
  assert.equal(movedToChild.length, 2);

  tree = moveNodeToFolder(tree, item.id, folderB.id);
  assert.equal(tree[0].children.length, 0);
  assert.equal(tree[1].children.length, 1);
  assert.equal(tree[1].children[0].id, item.id);

  tree = removeNodeById(tree, item.id);
  assert.equal(flattenPinnedItems(tree).length, 0);
});

test('reconcileBindings prefers existing live tabId and falls back to URL match', () => {
  const fav = createPinnedItemNode('Mail', 'https://mail.google.com');
  const pin = createPinnedItemNode('Docs', 'https://docs.example.com/');
  const tabs = [
    { id: 10, url: 'https://mail.google.com/inbox', active: false },
    { id: 11, url: 'https://docs.example.com#top', active: true },
    { id: 12, url: 'https://news.ycombinator.com', active: false },
  ];

  // Existing binding keeps tab 10 even though URL navigated to /inbox
  const bindings = reconcileBindings(tabs, [fav], [pin], { [fav.id]: 10 });
  assert.equal(bindings[fav.id], 10);
  assert.equal(bindings[pin.id], 11);

  const classified = classifySpaceTabs({
    tabs,
    activeSpaceId: 'default',
    favorites: [fav],
    pinnedTree: [pin],
    bindings,
  });
  assert.equal(classified.favoriteEntries[0].liveTab.id, 10);
  assert.equal(classified.pinnedTreeWithState[0].isActive, true);
  assert.deepEqual(
    classified.todayTabs.map((tab) => tab.id),
    [12]
  );
});

test('classifySpaceTabs filters Today tabs to the active space only', () => {
  const tabs = [
    { id: 1, url: 'https://a.com', vivExtData: '{"workspaceId":"work"}' },
    { id: 2, url: 'https://b.com', vivExtData: '{"workspaceId":"personal"}' },
    { id: 3, url: 'https://c.com' },
  ];
  const result = classifySpaceTabs({
    tabs,
    activeSpaceId: 'work',
    favorites: [],
    pinnedTree: [],
    bindings: {},
  });
  assert.deepEqual(
    result.todayTabs.map((tab) => tab.id),
    [1]
  );
});

test('reconcileBindings with pinnedBySpace preserves bindings across Spaces and matches pendingUrl', () => {
  const workPin = createPinnedItemNode('Mail', 'https://gmail.com');
  const lifePin = createPinnedItemNode('Notion', 'https://notion.so');
  const pinnedBySpace = {
    work: [workPin],
    life: [lifePin],
  };
  const tabs = [
    { id: 101, url: 'https://accounts.google.com/signin', vivExtData: '{"workspaceId":"work"}' },
    { id: 102, url: '', pendingUrl: 'https://www.notion.so/', vivExtData: '{"workspaceId":"life"}' },
    { id: 103, url: 'https://www.notion.so/', vivExtData: '{"workspaceId":"work"}' },
  ];
  const bindings = reconcileBindings(tabs, [], pinnedBySpace, { [workPin.id]: 101 });
  assert.equal(bindings[workPin.id], 101);
  assert.equal(bindings[lifePin.id], 102);
});

test('flattenPinnedItems counts saved tabs recursively for collapsed folder badges', () => {
  const emptyFolder = createFolderNode('Empty');
  const outer = createFolderNode('Projects');
  const inner = createFolderNode('Docs');
  let tree = insertNode([], null, outer);
  tree = insertNode(tree, outer.id, inner);
  tree = insertNode(tree, outer.id, createPinnedItemNode('Repo', 'https://github.com'));
  tree = insertNode(tree, inner.id, createPinnedItemNode('Spec', 'https://example.com/spec'));
  tree = insertNode(tree, inner.id, createPinnedItemNode('Guide', 'https://example.com/guide'));

  assert.equal(flattenPinnedItems(emptyFolder.children).length, 0);
  assert.equal(flattenPinnedItems(tree[0].children).length, 3);
});

test('updateNodeUrl updates nested item URLs, handles favicons by origin, and ignores folders', () => {
  const folder = createFolderNode('Work');
  const item = createPinnedItemNode('Docs', 'https://example.com/v1', 'https://example.com/icon.png');
  let tree = insertNode([], null, folder);
  tree = insertNode(tree, folder.id, item);

  const sameOrigin = updateNodeUrl(tree, item.id, 'https://example.com/v2');
  assert.equal(sameOrigin[0].children[0].url, 'https://example.com/v2');
  assert.equal(sameOrigin[0].children[0].favicon, 'https://example.com/icon.png');

  const diffOrigin = updateNodeUrl(sameOrigin, item.id, 'https://other.org/home');
  assert.equal(diffOrigin[0].children[0].url, 'https://other.org/home');
  assert.equal(diffOrigin[0].children[0].favicon, '');

  const ignoredFolder = updateNodeUrl(diffOrigin, folder.id, 'https://other.org');
  assert.equal(ignoredFolder[0].url, undefined);

  const ignoredEmpty = updateNodeUrl(diffOrigin, item.id, '   ');
  assert.equal(ignoredEmpty[0].children[0].url, 'https://other.org/home');
});
