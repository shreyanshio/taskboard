import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(scriptDir, '..', 'dist');

function requiredFile(relativePath) {
  const fullPath = path.resolve(distDir, relativePath);
  assert.ok(
    fullPath.startsWith(`${distDir}${path.sep}`) || fullPath === distDir,
    `Invalid generated asset path: ${relativePath}`,
  );
  assert.ok(fs.existsSync(fullPath), `Required PWA build artifact is missing: ${relativePath}`);
  return fullPath;
}

assert.ok(fs.existsSync(distDir), 'dist/ is missing. Run npm run build before PWA validation.');

const manifestPath = requiredFile('manifest.webmanifest');
const indexPath = requiredFile('index.html');
const workerPath = requiredFile('sw.js');
const offlinePath = requiredFile('offline.html');

let manifest;
try {
  manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
} catch (error) {
  throw new Error(
    `Generated manifest is not valid JSON: ${error instanceof Error ? error.message : String(error)}`,
  );
}

assert.equal(manifest.name, 'TASKBOARD', 'Manifest name must be TASKBOARD');
assert.equal(manifest.short_name, 'TASKBOARD', 'Manifest short_name must be TASKBOARD');
assert.equal(manifest.start_url, '/', 'Manifest start_url must be /');
assert.equal(manifest.scope, '/', 'Manifest scope must be /');
assert.equal(manifest.display, 'standalone', 'Manifest display must be standalone');
assert.equal(manifest.theme_color, '#111418', 'Manifest theme color mismatch');
assert.equal(manifest.background_color, '#111418', 'Manifest background color mismatch');
assert.ok(Array.isArray(manifest.icons), 'Manifest icons must be an array');

const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
function assertPng(relativePath, expectedWidth, expectedHeight) {
  const file = requiredFile(relativePath);
  const bytes = fs.readFileSync(file);
  assert.ok(bytes.length >= 24, `${relativePath} is too small to be a valid PNG`);
  assert.ok(bytes.subarray(0, 8).equals(pngSignature), `${relativePath} is not a PNG file`);
  assert.equal(bytes.readUInt32BE(16), expectedWidth, `${relativePath} width mismatch`);
  assert.equal(bytes.readUInt32BE(20), expectedHeight, `${relativePath} height mismatch`);
}

const requiredIcons = [
  { src: '/icons/icon-192.png', width: 192, height: 192, purpose: 'any' },
  { src: '/icons/icon-512.png', width: 512, height: 512, purpose: 'any' },
  { src: '/icons/icon-maskable-512.png', width: 512, height: 512, purpose: 'maskable' },
];
for (const expected of requiredIcons) {
  const entry = manifest.icons.find(
    (icon) =>
      icon.src === expected.src &&
      icon.sizes === `${expected.width}x${expected.height}` &&
      (icon.purpose || 'any') === expected.purpose,
  );
  assert.ok(entry, `Manifest is missing required icon declaration: ${expected.src}`);
  assertPng(expected.src.slice(1), expected.width, expected.height);
}
assertPng('icons/apple-touch-icon.png', 180, 180);

const indexHtml = fs.readFileSync(indexPath, 'utf8');
assert.ok(
  indexHtml.includes('rel="manifest"') && indexHtml.includes('manifest.webmanifest'),
  'Built index.html must reference the generated web manifest',
);
assert.ok(
  indexHtml.includes('apple-touch-icon'),
  'Built index.html must reference the Apple touch icon',
);

const offlineHtml = fs.readFileSync(offlinePath, 'utf8');
assert.ok(
  offlineHtml.toLowerCase().includes('currently offline'),
  'Offline page must explain the offline state',
);
assert.ok(
  offlineHtml.includes('href="/"'),
  'Offline page must provide a retry link to the application',
);
assert.ok(
  !offlineHtml.toLowerCase().includes('<script'),
  'Offline fallback must not execute inline scripts',
);

const workerCode = fs.readFileSync(workerPath, 'utf8');
assert.ok(workerCode.length > 1000, 'Generated service worker is unexpectedly small');
for (const marker of [
  'offline.html',
  'NetworkOnly',
  '/api/',
  'supabase.co',
  'authorization',
  'cleanupOutdatedCaches',
]) {
  assert.ok(
    workerCode.toLowerCase().includes(marker.toLowerCase()),
    `Generated service worker is missing expected PWA/security marker: ${marker}`,
  );
}
assert.ok(
  workerCode.includes('/offline.html'),
  'Generated service worker must use the explicit offline navigation fallback',
);

console.log(
  'PWA artifact validation passed: manifest, icons, offline fallback, service worker and network-only security rules.',
);
