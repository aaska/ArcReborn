import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  getModStatus,
  installMod,
  patchWindowHtmlContent,
  uninstallMod,
  unpatchWindowHtmlContent,
} from '../scripts/patcher.js';
import { PATCH_MARKERS } from '../src/constants.js';

const SAMPLE_WINDOW_HTML = `<!-- Vivaldi window document -->
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <title>Vivaldi</title>
  <link rel="stylesheet" href="style/common.css" />
</head>
<body>
</body>
</html>
`;

function createTempFixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'arcreborn-test-'));
  const vivaldiDir = path.join(root, 'vivaldi');
  const srcDir = path.join(root, 'src');
  fs.mkdirSync(vivaldiDir, { recursive: true });
  fs.mkdirSync(path.join(srcDir, 'styles'), { recursive: true });
  fs.writeFileSync(path.join(vivaldiDir, 'window.html'), SAMPLE_WINDOW_HTML, 'utf8');
  fs.writeFileSync(path.join(srcDir, 'main.js'), 'export const ok = true;\n', 'utf8');
  fs.writeFileSync(path.join(srcDir, 'styles', 'arc-reborn.css'), 'body {}\n', 'utf8');
  return { root, vivaldiDir, srcDir };
}

test('patchWindowHtmlContent is idempotent and unpatch restores clean HTML', () => {
  const once = patchWindowHtmlContent(SAMPLE_WINDOW_HTML);
  const twice = patchWindowHtmlContent(once);
  assert.equal(twice, once);
  assert.equal(once.split(PATCH_MARKERS.START).length - 1, 2);

  const stripped = unpatchWindowHtmlContent(twice);
  assert.equal(stripped.includes(PATCH_MARKERS.START), false);
  assert.equal(stripped.includes('arcreborn/main.js'), false);
});

test('installMod dry-run makes zero writes', () => {
  const { root, vivaldiDir, srcDir } = createTempFixture();
  try {
    const res = installMod({ vivaldiDir, srcDir, dryRun: true });
    assert.equal(res.dryRun, true);
    assert.equal(fs.readFileSync(path.join(vivaldiDir, 'window.html'), 'utf8'), SAMPLE_WINDOW_HTML);
    assert.equal(fs.existsSync(path.join(vivaldiDir, 'arcreborn')), false);
    assert.equal(fs.existsSync(path.join(vivaldiDir, 'window.html.arcreborn.bak')), false);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('installMod, status, re-install, and uninstall restore original window.html cleanly', () => {
  const { root, vivaldiDir, srcDir } = createTempFixture();
  try {
    installMod({ vivaldiDir, srcDir });
    const status = getModStatus({ vivaldiDir });
    assert.equal(status.patched, true);
    assert.equal(status.backupExists, true);
    assert.equal(status.modDirExists, true);

    // Re-install must not duplicate tags or overwrite backup
    installMod({ vivaldiDir, srcDir });
    const patched = fs.readFileSync(path.join(vivaldiDir, 'window.html'), 'utf8');
    assert.equal(patched.split('arcreborn/main.js').length - 1, 1);

    uninstallMod({ vivaldiDir });
    const after = getModStatus({ vivaldiDir });
    assert.equal(after.patched, false);
    assert.equal(after.backupExists, false);
    assert.equal(after.modDirExists, false);
    assert.equal(fs.readFileSync(path.join(vivaldiDir, 'window.html'), 'utf8'), SAMPLE_WINDOW_HTML);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('installMod throws clear error when window.html is missing', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'arcreborn-missing-'));
  try {
    assert.throws(() => installMod({ vivaldiDir: root, srcDir: root }), /window\.html not found/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
