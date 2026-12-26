import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  detectVivaldiResourcesDir,
  getModStatus,
  installMod,
  uninstallMod,
} from './patcher.js';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_DIR = path.join(ROOT_DIR, 'src');

function parseArgs(argv) {
  const command = argv[0] || 'status';
  let dryRun = false;
  let customDir = '';
  for (let i = 1; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg === '--vivaldi-dir') {
      customDir = argv[i + 1] || '';
      i += 1;
    }
  }
  return { command, dryRun, customDir };
}

function printActions(label, actions) {
  console.log(label);
  for (const action of actions) {
    console.log(`  - ${action}`);
  }
}

function main() {
  const { command, dryRun, customDir } = parseArgs(process.argv.slice(2));
  const vivaldiDir = detectVivaldiResourcesDir(process.platform, customDir);

  if (command === 'status') {
    const status = getModStatus({ vivaldiDir });
    console.log(`Vivaldi resources: ${status.vivaldiDir}`);
    console.log(`window.html patched: ${status.patched ? 'YES' : 'NO'}`);
    console.log(`Backup exists: ${status.backupExists ? 'YES' : 'NO'}`);
    console.log(`Mod files copied: ${status.modDirExists ? 'YES' : 'NO'}`);
    return;
  }

  if (command === 'install') {
    const result = installMod({ vivaldiDir, srcDir: SRC_DIR, dryRun });
    const header = result.dryRun
      ? '[DRY RUN] ArcReborn install plan (no files modified):'
      : 'ArcReborn installed successfully:';
    printActions(header, result.actions);
    if (!result.dryRun) {
      console.log('Restart Vivaldi to activate ArcReborn.');
    }
    return;
  }

  if (command === 'uninstall') {
    const result = uninstallMod({ vivaldiDir, dryRun });
    const header = result.dryRun
      ? '[DRY RUN] ArcReborn uninstall plan (no files modified):'
      : 'ArcReborn uninstalled successfully:';
    printActions(header, result.actions);
    if (!result.dryRun) {
      console.log('Restart Vivaldi to return to the native tab bar.');
    }
    return;
  }

  console.error(`Unknown command: "${command}". Use install, uninstall, or status.`);
  process.exitCode = 1;
}

try {
  main();
} catch (err) {
  console.error(`[ArcReborn] ${err.message}`);
  process.exitCode = 1;
}
