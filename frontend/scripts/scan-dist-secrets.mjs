import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '..', 'dist');

if (!fs.existsSync(distDir)) {
  console.error('dist/ directory not found. Run npm run build first.');
  process.exit(1);
}

const TEXT_EXTENSIONS = new Set(['.js', '.mjs', '.css', '.html', '.json', '.txt', '.svg']);
const SECRET_PATTERNS = [
  { name: 'sb_secret_key', re: /sb_secret_[A-Za-z0-9_-]{12,}/ },
  { name: 'jwt_token', re: /eyJhbGciOi[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/ },
  { name: 'private_key', re: /BEGIN [A-Z ]*PRIVATE KEY/ },
  { name: 'postgres_creds', re: /postgres(?:ql)?:\/\/[^/\s:@]+:[^/\s@]+@/i },
  { name: 'google_client_secret', re: /GOCSPX-[A-Za-z0-9_-]{15,}/ },
  { name: 'cloudflare_token', re: /cfut_[A-Za-z0-9_-]{20,}/ },
  { name: 'service_role_env_name', re: /\bSUPABASE_SERVICE_ROLE_KEY\b/ },
];

let sourceMaps = 0;
let findings = 0;

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
      continue;
    }
    if (entry.name.endsWith('.map')) {
      console.error(`FAIL source_map_found=${path.relative(distDir, full)}`);
      sourceMaps++;
      continue;
    }
    if (!TEXT_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) continue;
    const content = fs.readFileSync(full, 'utf8');
    for (const { name, re } of SECRET_PATTERNS) {
      if (re.test(content)) {
        // Never print matched secret text — print filename and pattern label only.
        console.error(`FAIL file=${path.relative(distDir, full)} pattern=${name}`);
        findings++;
      }
    }
  }
}

walk(distDir);

if (sourceMaps > 0 || findings > 0) {
  console.error(`Bundle secret scan failed: sourceMaps=${sourceMaps} findings=${findings}`);
  process.exit(1);
}

console.log('Bundle secret scan passed: sourceMaps=0 findings=0');
