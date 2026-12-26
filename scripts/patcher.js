import fs from 'node:fs';
import path from 'node:path';
import { PATCH_MARKERS } from '../src/constants.js';

const HEAD_BLOCK = [
  PATCH_MARKERS.START,
  '  <link rel="stylesheet" href="arcreborn/styles/arc-reborn.css" />',
  PATCH_MARKERS.END,
].join('\n');

const BODY_BLOCK = [
  PATCH_MARKERS.START,
  '  <script type="module" src="arcreborn/main.js"></script>',
  PATCH_MARKERS.END,
].join('\n');

const MARKED_BLOCK_RE = new RegExp(
  `\\s*${escapeRegExp(PATCH_MARKERS.START)}[\\s\\S]*?${escapeRegExp(PATCH_MARKERS.END)}`,
  'g'
);

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getCandidateDirs(platform) {
  if (platform === 'darwin') {
    return [
      '/Applications/Vivaldi.app/Contents/Frameworks/Vivaldi Framework.framework/Versions/Current/Resources/vivaldi',
      '/Applications/Vivaldi.app/Contents/Versions/Current/Vivaldi Framework.framework/Resources/vivaldi',
    ];
  }
  if (platform === 'linux') {
    return [
      '/opt/vivaldi/resources/vivaldi',
      '/usr/share/vivaldi/resources/vivaldi',
      '/opt/vivaldi-snapshot/resources/vivaldi',
    ];
  }
  if (platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA || '';
    return localAppData
      ? [path.join(localAppData, 'Vivaldi', 'Application')]
      : [];
  }
  return [];
}

export function detectVivaldiResourcesDir(platform = process.platform, customDir = '') {
  if (customDir) {
    const resolved = path.resolve(customDir);
    if (!fs.existsSync(path.join(resolved, 'window.html'))) {
      throw new Error(`No window.html found in custom Vivaldi directory: ${resolved}`);
    }
    return resolved;
  }
  for (const candidate of getCandidateDirs(platform)) {
    if (fs.existsSync(path.join(candidate, 'window.html'))) {
      return candidate;
    }
  }
  if (platform === 'darwin') {
    const versionsRoot = '/Applications/Vivaldi.app/Contents/Frameworks/Vivaldi Framework.framework/Versions';
    if (fs.existsSync(versionsRoot)) {
      const entries = fs.readdirSync(versionsRoot).filter((name) => name !== 'Current').sort().reverse();
      for (const entry of entries) {
        const candidate = path.join(versionsRoot, entry, 'Resources', 'vivaldi');
        if (fs.existsSync(path.join(candidate, 'window.html'))) {
          return candidate;
        }
      }
    }
  }
  throw new Error(
    `Could not auto-detect Vivaldi resources directory for platform "${platform}". Pass --vivaldi-dir <path>.`
  );
}

export function patchWindowHtmlContent(html) {
  const cleaned = unpatchWindowHtmlContent(html);
  if (!/<\/head>/i.test(cleaned) || !/<\/body>/i.test(cleaned)) {
    throw new Error('window.html is missing required </head> or </body> closing tags.');
  }
  const withHead = cleaned.replace(/<\/head>/i, `${HEAD_BLOCK}\n</head>`);
  return withHead.replace(/<\/body>/i, `${BODY_BLOCK}\n</body>`);
}

export function unpatchWindowHtmlContent(html) {
  return String(html || '').replace(MARKED_BLOCK_RE, '');
}

export function getModStatus({ vivaldiDir }) {
  const windowHtmlPath = path.join(vivaldiDir, 'window.html');
  const backupPath = path.join(vivaldiDir, 'window.html.arcreborn.bak');
  const targetModDir = path.join(vivaldiDir, 'arcreborn');
  const windowHtmlExists = fs.existsSync(windowHtmlPath);
  const patched = windowHtmlExists
    ? fs.readFileSync(windowHtmlPath, 'utf8').includes(PATCH_MARKERS.START)
    : false;
  return {
    vivaldiDir,
    windowHtmlPath,
    windowHtmlExists,
    patched,
    backupExists: fs.existsSync(backupPath),
    modDirExists: fs.existsSync(targetModDir),
  };
}

export function installMod({ vivaldiDir, srcDir, dryRun = false }) {
  const windowHtmlPath = path.join(vivaldiDir, 'window.html');
  const backupPath = path.join(vivaldiDir, 'window.html.arcreborn.bak');
  const targetModDir = path.join(vivaldiDir, 'arcreborn');

  if (!fs.existsSync(windowHtmlPath)) {
    throw new Error(`window.html not found at ${windowHtmlPath}`);
  }
  if (!fs.existsSync(srcDir)) {
    throw new Error(`Source directory not found at ${srcDir}`);
  }

  const originalHtml = fs.readFileSync(windowHtmlPath, 'utf8');
  const patchedHtml = patchWindowHtmlContent(originalHtml);
  const willBackup = !fs.existsSync(backupPath);
  const actions = [
    willBackup ? `Create backup: ${backupPath}` : `Keep existing backup: ${backupPath}`,
    `Copy ${srcDir} -> ${targetModDir}`,
    `Patch ${windowHtmlPath} with ArcReborn CSS & ES module tags`,
  ];

  if (dryRun) {
    return { dryRun: true, vivaldiDir, actions, patchedHtml };
  }

  if (willBackup) {
    fs.writeFileSync(backupPath, originalHtml, 'utf8');
  }
  fs.rmSync(targetModDir, { recursive: true, force: true });
  fs.cpSync(srcDir, targetModDir, { recursive: true });
  fs.writeFileSync(windowHtmlPath, patchedHtml, 'utf8');

  return { dryRun: false, vivaldiDir, actions, patchedHtml };
}

export function uninstallMod({ vivaldiDir, dryRun = false }) {
  const windowHtmlPath = path.join(vivaldiDir, 'window.html');
  const backupPath = path.join(vivaldiDir, 'window.html.arcreborn.bak');
  const targetModDir = path.join(vivaldiDir, 'arcreborn');

  if (!fs.existsSync(windowHtmlPath)) {
    throw new Error(`window.html not found at ${windowHtmlPath}`);
  }

  const hasBackup = fs.existsSync(backupPath);
  const actions = [
    fs.existsSync(targetModDir) ? `Remove ${targetModDir}` : `No mod directory at ${targetModDir}`,
    hasBackup
      ? `Restore ${windowHtmlPath} from ${backupPath} and remove backup`
      : `Strip ArcReborn markers from ${windowHtmlPath}`,
  ];

  if (dryRun) {
    return { dryRun: true, vivaldiDir, actions };
  }

  fs.rmSync(targetModDir, { recursive: true, force: true });
  if (hasBackup) {
    fs.copyFileSync(backupPath, windowHtmlPath);
    fs.rmSync(backupPath, { force: true });
  } else {
    const current = fs.readFileSync(windowHtmlPath, 'utf8');
    fs.writeFileSync(windowHtmlPath, unpatchWindowHtmlContent(current), 'utf8');
  }

  return { dryRun: false, vivaldiDir, actions };
}
