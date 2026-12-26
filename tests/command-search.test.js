import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isLikelyUrl,
  rankCommandResults,
  toNavigableUrl,
} from '../src/core/command-search.js';

test('isLikelyUrl and toNavigableUrl handle schemes, localhost, domains, and search queries', () => {
  assert.equal(isLikelyUrl('https://github.com/openai'), true);
  assert.equal(isLikelyUrl('vivaldi://settings'), true);
  assert.equal(isLikelyUrl('localhost:3000/app'), true);
  assert.equal(isLikelyUrl('example.com/docs'), true);
  assert.equal(isLikelyUrl('how to cook pasta'), false);

  assert.equal(toNavigableUrl('example.com'), 'https://example.com');
  assert.equal(toNavigableUrl('localhost:5173'), 'http://localhost:5173');
  assert.equal(
    toNavigableUrl('arc browser', 'https://duckduckgo.com/?q=%s'),
    'https://duckduckgo.com/?q=arc%20browser'
  );
});

test('rankCommandResults prioritizes direct URL navigation and open tabs over pinned/workspaces', () => {
  const results = rankCommandResults({
    query: 'git',
    tabs: [{ id: 1, title: 'GitHub Dashboard', url: 'https://github.com' }],
    favorites: [{ id: 'f1', title: 'GitLab', url: 'https://gitlab.com' }],
    pinnedItems: [{ id: 'p1', title: 'Git Docs', url: 'https://git-scm.com' }],
    workspaces: [
      { id: 'default', name: 'Default', icon: '✦' },
      { id: 'git-ws', name: 'Git Projects', icon: '💻' },
    ],
    activeSpaceId: 'default',
  });
  assert.equal(results[0].kind, 'open-tab');
  assert.equal(results[1].kind, 'favorite');
  assert.equal(results[2].kind, 'pinned');
  assert.equal(results[3].kind, 'workspace');

  const urlResults = rankCommandResults({ query: 'example.com' });
  assert.equal(urlResults[0].kind, 'navigate');
  assert.equal(urlResults[0].url, 'https://example.com');
});

test('rankCommandResults returns open tabs and workspaces on empty query', () => {
  const results = rankCommandResults({
    query: '',
    tabs: [{ id: 1, title: 'Docs', url: 'https://docs.example' }],
    workspaces: [
      { id: 'default', name: 'Default' },
      { id: 'work', name: 'Work' },
    ],
    activeSpaceId: 'default',
  });
  assert.equal(results.length, 2);
  assert.equal(results[0].kind, 'open-tab');
  assert.equal(results[1].kind, 'workspace');
});
