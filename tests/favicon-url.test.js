import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getFaviconCandidates,
  isLocalHost,
  isPersistableFaviconUrl,
  isSafeImageUrl,
  syncFaviconsFromTabs,
} from '../src/core/favicon-url.js';

test('isSafeImageUrl allows safe schemes and rejects unsafe or invalid values', () => {
  assert.equal(isSafeImageUrl('https://example.com/icon.png'), 'https://example.com/icon.png');
  assert.equal(isSafeImageUrl('chrome-extension://abc/icon.png'), 'chrome-extension://abc/icon.png');
  assert.equal(isSafeImageUrl('data:image/png;base64,AAAA'), 'data:image/png;base64,AAAA');
  assert.equal(isSafeImageUrl('javascript:alert(1)'), '');
  assert.equal(isSafeImageUrl('file:///etc/passwd'), '');
  assert.equal(isSafeImageUrl(''), '');
});

test('isPersistableFaviconUrl rejects synthetic placeholder favicon URLs', () => {
  assert.equal(isPersistableFaviconUrl('http://192.168.1.10:8123/static/icons/favicon.ico'), 'http://192.168.1.10:8123/static/icons/favicon.ico');
  assert.equal(isPersistableFaviconUrl('data:image/png;base64,AAAA'), 'data:image/png;base64,AAAA');
  assert.equal(isPersistableFaviconUrl('chrome://favicon2/?size=32&pageUrl=http://localhost'), '');
  assert.equal(isPersistableFaviconUrl('https://www.google.com/s2/favicons?sz=64&domain_url=https://a.com'), '');
  assert.equal(isPersistableFaviconUrl('javascript:alert(1)'), '');
});

test('isLocalHost detects loopback, RFC 1918, Tailscale, IPv6 private, and LAN hostnames', () => {
  for (const host of [
    'localhost',
    '127.0.0.1',
    '::1',
    '[::1]',
    '[fd00::1]',
    '[fe80::1]',
    '192.168.1.50',
    '10.0.0.5',
    '172.16.0.1',
    '172.31.255.1',
    '100.64.0.1',
    '169.254.1.1',
    'printer.local',
    'nas.lan',
    'homeassistant.home',
    'app.internal',
    'box.ts.net',
    'unraid',
  ]) {
    assert.equal(isLocalHost(host), true, `expected ${host} to be local`);
  }
  for (const host of ['github.com', '8.8.8.8', '172.32.0.1', '100.128.0.1', '']) {
    assert.equal(isLocalHost(host), false, `expected ${host} to be non-local`);
  }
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

test('getFaviconCandidates keeps LAN, localhost, and internal URLs local-only and rejects javascript:', () => {
  const local = getFaviconCandidates({ url: 'http://localhost:3000/app' });
  assert.deepEqual(local, [
    'http://localhost:3000/favicon.ico',
    'chrome://favicon2/?size=32&scaleFactor=2x&pageUrl=http%3A%2F%2Flocalhost%3A3000%2Fapp',
  ]);

  const lan = getFaviconCandidates({ url: 'http://192.168.1.50:8123/lovelace' });
  assert.deepEqual(lan, [
    'http://192.168.1.50:8123/favicon.ico',
    'chrome://favicon2/?size=32&scaleFactor=2x&pageUrl=http%3A%2F%2F192.168.1.50%3A8123%2Flovelace',
  ]);

  const internal = getFaviconCandidates({ url: 'vivaldi://settings' });
  assert.equal(internal.length, 1);
  assert.ok(internal[0].startsWith('chrome://favicon2/'));

  assert.deepEqual(getFaviconCandidates({ url: 'javascript:alert(1)' }), []);
});

test('syncFaviconsFromTabs persists real same-host icons and protects against cross-host/synthetic overwrites', () => {
  const tabs = [
    { id: 1, url: 'http://192.168.1.50:8123/lovelace', favIconUrl: 'http://192.168.1.50:8123/static/ha.png' },
    { id: 2, url: 'https://www.notion.so/workspace', favIconUrl: 'https://www.notion.so/front/favicon.ico' },
    { id: 3, url: 'https://accounts.google.com/signin', favIconUrl: 'https://accounts.google.com/favicon.ico' },
    { id: 4, url: 'http://nas.lan/', favIconUrl: 'chrome://favicon2/?size=32&pageUrl=http://nas.lan/' },
  ];
  const favorites = [
    { id: 'f1', type: 'item', url: 'http://192.168.1.50:8123', favicon: '' },
    { id: 'f2', type: 'item', url: 'http://notion.so/docs', favicon: '' },
  ];
  const pinnedBySpace = {
    home: [
      {
        id: 'fld1',
        type: 'folder',
        title: 'Local',
        children: [
          { id: 'p1', type: 'item', url: 'https://mail.example.com', favicon: 'https://mail.example.com/old.png' },
          { id: 'p2', type: 'item', url: 'http://nas.lan/', favicon: '' },
        ],
      },
    ],
  };
  const bindings = { f1: 1, f2: 2, p1: 3, p2: 4 };

  const first = syncFaviconsFromTabs({ tabs, favorites, pinnedBySpace, bindings });
  assert.equal(first.favoritesChanged, true);
  assert.equal(first.pinnedChanged, false);
  assert.equal(first.favorites[0].favicon, 'http://192.168.1.50:8123/static/ha.png');
  assert.equal(first.favorites[1].favicon, 'https://www.notion.so/front/favicon.ico');
  assert.equal(first.pinnedBySpace.home[0].children[0].favicon, 'https://mail.example.com/old.png');
  assert.equal(first.pinnedBySpace.home[0].children[1].favicon, '');

  const second = syncFaviconsFromTabs({
    tabs,
    favorites: first.favorites,
    pinnedBySpace: first.pinnedBySpace,
    bindings,
  });
  assert.equal(second.favoritesChanged, false);
  assert.equal(second.pinnedChanged, false);
  assert.equal(second.favorites, first.favorites);

  const nestedPin = syncFaviconsFromTabs({
    tabs: [{ id: 9, url: 'http://nas.lan/web', favIconUrl: 'http://nas.lan/icon.svg' }],
    favorites: [],
    pinnedBySpace,
    bindings: { p2: 9 },
  });
  assert.equal(nestedPin.pinnedChanged, true);
  assert.equal(nestedPin.pinnedBySpace.home[0].children[1].favicon, 'http://nas.lan/icon.svg');
});
