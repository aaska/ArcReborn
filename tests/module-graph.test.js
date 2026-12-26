import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_DIR = path.join(ROOT_DIR, 'src');

function collectJsFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectJsFiles(fullPath));
    } else if (entry.name.endsWith('.js')) {
      results.push(fullPath);
    }
  }
  return results;
}

test('all relative imports in src/**/*.js resolve to existing files', () => {
  const importRe = /\b(?:import|export)\s+(?:[^'"]*?\s+from\s+)?['"](\.[^'"]+)['"]/g;
  const files = collectJsFiles(SRC_DIR);
  assert.ok(files.length > 0, 'expected source JS files');

  const broken = [];
  for (const filePath of files) {
    const content = fs.readFileSync(filePath, 'utf8');
    let match;
    while ((match = importRe.exec(content)) !== null) {
      const target = path.resolve(path.dirname(filePath), match[1]);
      if (!fs.existsSync(target)) {
        broken.push(`${path.relative(ROOT_DIR, filePath)} -> ${match[1]}`);
      }
    }
  }
  assert.deepEqual(broken, [], `Broken imports found:\n${broken.join('\n')}`);
});

test('src/main.js ES module graph links cleanly in Node', async () => {
  const originalDocument = globalThis.document;
  try {
    delete globalThis.document;
    await import('../src/main.js');
  } finally {
    if (originalDocument !== undefined) {
      globalThis.document = originalDocument;
    }
  }
});
