import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getFaviconCandidates,
  isLocalHost,
  isSafeImageUrl,
} from '../src/core/favicon-url.js';

test('isSafeImageUrl allows safe schemes and rejects unsafe or invalid values', () => {
  assert.equal(isSafeImageUrl('https://example.com/icon.png'), 'https://example.com/icon.png');
  assert.equal(isSafeImageUrl('chrome-extension://abc/icon.png'), 'chrome-extension://abc/icon.png');
  assert.equal(isSafeImageUrl('data:image/png;base64,AAAA'), 'data:image/png;base64,AAAA');
  assert.equal(isSafeImageUrl('javascript:alert(1)'), '');
  assert.equal(isSafeImageUrl('file:///etc/passwd'), '');
  assert.equal(isSafeImageUrl(''), '');
});

test('isLocalHost detects loopback and .local hostnames', () => {
  assert.equal(isLocalHost('localhost'), true);
  assert.equal(isLocalHost('127.0.0.1'), true);
  assert.equal(isLocalHost('[::1]'), true);
  assert.equal(isLocalHost('printer.local'), true);
  assert.equal(isLocalHost('github.com'), false);
});

test('getFaviconCandidates prioritizes liveTab.favIconUrl and deduplicates fallbacks', () => {
  const candidates = getFaviconCandidates({
    title: 'GitHub',
    url: 'https://github.com/openai',
    favicon: 'https://github.com/favicon.ico',
    liveTab: {
      url: 'https://github.com/openai/repo',
      favIconUrl: 'https://github.githubassets.com/favicons/favicon.svg',
    },
  });
  assert.equal(candidates[0], 'https://github.githubassets.com/favicons/favicon.svg');
  assert.equal(candidates[1], 'https://github.com/favicon.ico');
  assert.equal(
    candidates[2],
    'https://www.google.com/s2/favicons?sz=64&domain_url=https%3A%2F%2Fgithub.com'
  );
  assert.ok(candidates[3].startsWith('chrome://favicon2/?size=32&scaleFactor=2x&pageUrl='));
  assert.equal(candidates.length, new Set(candidates).size);
});

test('getFaviconCandidates builds ordered fallbacks for unloaded imported public URLs', () => {
  const candidates = getFaviconCandidates({
    title: 'Notion',
    url: 'https://www.notion.so/docs',
    favicon: '',
  });
  assert.deepEqual(candidates, [
    'https://www.google.com/s2/favicons?sz=64&domain_url=https%3A%2F%2Fwww.notion.so',
    'chrome://favicon2/?size=32&scaleFactor=2x&pageUrl=https%3A%2F%2Fwww.notion.so%2Fdocs',
    'https://www.notion.so/favicon.ico',
  ]);
});

test('getFaviconCandidates keeps localhost and vivaldi URLs local-only and rejects javascript:', () => {
  const local = getFaviconCandidates({ url: 'http://localhost:3000/app' });
  assert.equal(local.length, 1);
  assert.ok(local[0].startsWith('chrome://favicon2/'));

  const internal = getFaviconCandidates({ url: 'vivaldi://settings' });
  assert.equal(internal.length, 1);
  assert.ok(internal[0].startsWith('chrome://favicon2/'));

  assert.deepEqual(getFaviconCandidates({ url: 'javascript:alert(1)' }), []);
});
