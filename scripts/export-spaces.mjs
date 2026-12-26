import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseImportPayload } from '../src/core/import-parser.js';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_OUTPUT = path.join(ROOT_DIR, 'arcreborn-import.json');

const DEFAULT_INPUTS = Object.freeze({
  dia: path.join(os.homedir(), 'Library/Application Support/Dia/User Data/Default/Bookmarks'),
  arc: path.join(os.homedir(), 'Library/Application Support/Arc/StorableSidebar.json'),
});

function parseArgs(argv) {
  let source = 'arc';
  let input = '';
  let output = DEFAULT_OUTPUT;
  let dryRun = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--source') {
      source = String(argv[i + 1] || '').toLowerCase();
      i += 1;
    } else if (arg === '--input') {
      input = argv[i + 1] || '';
      i += 1;
    } else if (arg === '--output') {
      output = argv[i + 1] || DEFAULT_OUTPUT;
      i += 1;
    } else if (arg === '--dry-run') {
      dryRun = true;
    }
  }
  return { source, input, output, dryRun };
}

function countTree(nodes) {
  let folders = 0;
  let links = 0;
  for (const node of Array.isArray(nodes) ? nodes : []) {
    if (node.type === 'folder') {
      const sub = countTree(node.children);
      folders += 1 + sub.folders;
      links += sub.links;
    } else {
      links += 1;
    }
  }
  return { folders, links };
}

function main() {
  const { source, input, output, dryRun } = parseArgs(process.argv.slice(2));
  const resolvedInput = path.resolve(input || DEFAULT_INPUTS[source] || '');
  if (!resolvedInput || !fs.existsSync(resolvedInput)) {
    throw new Error(`Input file not found: ${resolvedInput || '(none)'}`);
  }
  const rawText = fs.readFileSync(resolvedInput, 'utf8');
  const bundle = parseImportPayload(rawText);

  console.log(`Source (${bundle.source}): ${resolvedInput}`);
  console.log(`Favorites: ${bundle.favorites.length}`);
  console.log(`Spaces (${bundle.spaces.length}):`);
  let totalLinks = 0;
  for (const space of bundle.spaces) {
    const stats = countTree(space.pinnedTree);
    totalLinks += stats.links;
    console.log(`  - ${space.icon} ${space.name}: ${stats.folders} folders, ${stats.links} pins`);
  }
  console.log(`Total pins: ${totalLinks}`);

  if (dryRun) {
    console.log(`[DRY RUN] Would write bundle to: ${path.resolve(output)}`);
    return;
  }
  const outPath = path.resolve(output);
  fs.writeFileSync(outPath, JSON.stringify(bundle, null, 2), 'utf8');
  console.log(`Wrote import bundle to: ${outPath}`);
  console.log('Open Vivaldi -> click the ArcReborn ◫ button -> "Import Dia / Arc JSON" and select that file.');
}

try {
  main();
} catch (err) {
  console.error(`[ArcReborn] ${err.message}`);
  process.exitCode = 1;
}
