import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mergeActiveExtensions,
  VIVALDI_APP_ID,
} from '../src/core/extension-model.js';

test('mergeActiveExtensions keeps all enabled extensions and prefers active-tab badge state', () => {
  const toolbar = [
    {
      id: 'ext-bitwarden',
      name: 'Bitwarden',
      tabId: -1,
      enabled: true,
      badgeIcon: 'data:image/png;base64,DEFAULT',
      badgeText: '',
    },
    {
      id: 'ext-bitwarden',
      name: 'Bitwarden',
      tabId: 42,
      enabled: true,
      badgeIcon: 'data:image/png;base64,ACTIVE',
      badgeText: '3',
    },
    {
      id: VIVALDI_APP_ID,
      name: 'Vivaldi',
      enabled: true,
    },
    {
      id: 'ext-disabled',
      name: 'Disabled Ext',
      enabled: false,
    },
  ];
  const mgmt = [
    {
      id: 'ext-bitwarden',
      name: 'Bitwarden',
      type: 'extension',
      enabled: true,
      optionsUrl: 'chrome-extension://ext-bitwarden/options.html',
      icons: [{ size: 48, url: 'chrome-extension://ext-bitwarden/48.png' }],
    },
    {
      id: 'ext-zotero',
      name: 'Zotero Connector',
      type: 'extension',
      enabled: true,
      optionsUrl: 'chrome-extension://ext-zotero/prefs.html',
      icons: [
        { size: 16, url: 'chrome-extension://ext-zotero/16.png' },
        { size: 64, url: 'chrome-extension://ext-zotero/64.png' },
      ],
    },
    {
      id: 'ext-disabled',
      name: 'Disabled Ext',
      type: 'extension',
      enabled: false,
    },
    {
      id: 'theme-1',
      name: 'Dark Theme',
      type: 'theme',
      enabled: true,
    },
  ];

  const merged = mergeActiveExtensions(toolbar, mgmt, 42);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].id, 'ext-bitwarden');
  assert.equal(merged[0].iconUrl, 'data:image/png;base64,ACTIVE');
  assert.equal(merged[0].badgeText, '3');
  assert.equal(merged[0].optionsUrl, 'chrome-extension://ext-bitwarden/options.html');
  assert.equal(merged[1].id, 'ext-zotero');
  assert.equal(merged[1].iconUrl, 'chrome-extension://ext-zotero/64.png');
  assert.equal(merged[1].hasToolbarAction, false);
});

test('mergeActiveExtensions works when management list is empty', () => {
  const toolbar = [
    { id: 'ext-a', name: 'Ext A', enabled: true, badgeIcon: 'https://example.com/a.png' },
  ];
  const merged = mergeActiveExtensions(toolbar, [], 1);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].id, 'ext-a');
});
