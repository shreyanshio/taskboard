import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendDir = path.resolve(__dirname, '..');

const testFiles = fs
  .readdirSync(__dirname)
  .filter((name) => name.endsWith('.test.ts'))
  .sort();

if (testFiles.length === 0) {
  console.error('No *.test.ts files found in', __dirname);
  process.exit(1);
}

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'taskboard-tests-'));

try {
  const outfiles = [];
  for (const file of testFiles) {
    const outfile = path.join(tmpDir, file.replace(/\.ts$/, '.mjs'));
    await build({
      entryPoints: [path.join(__dirname, file)],
      bundle: true,
      platform: 'node',
      format: 'esm',
      target: 'node22',
      outfile,
      alias: {
        '@': path.join(frontendDir, 'src'),
      },
      define: {
        'import.meta.env': JSON.stringify({}),
      },
      banner: {
        js: `import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);`,
      },
    });
    outfiles.push(outfile);
  }

  const result = spawnSync(process.execPath, ['--test', ...outfiles], {
    stdio: 'inherit',
  });
  process.exitCode = result.status ?? 1;
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
