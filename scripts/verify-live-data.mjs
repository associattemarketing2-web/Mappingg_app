// Read-only data-integrity check against the live API.
//
// Downloads the public pins exactly as the app requests them (same /api/db query,
// same column list — read from src/services/publicData.ts), saves them to a temp
// file, then runs src/services/api/__tests__/liveData.test.ts over that copy. The
// test pushes every row through the app's own code (normalizePin, slugs, city /
// locality / developer groups) and fails on any mismatch.
//
// Makes one GET request to a public endpoint; nothing is signed in or written.
// Usage: node scripts/verify-live-data.mjs [baseUrl]     (npm run verify:data)
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = (process.argv[2] || process.env.EXPO_PUBLIC_API_BASE_URL || 'https://www.mappingg.com').replace(/\/+$/, '');

const source = readFileSync(new URL('../src/services/publicData.ts', import.meta.url), 'utf8');
const columns = /export const PIN_COLUMNS =\s*'([^']+)'/.exec(source)?.[1];
if (!columns) {
  console.error('Could not read PIN_COLUMNS from src/services/publicData.ts');
  process.exit(1);
}

const op = { table: 'pins', action: 'select', columns, order: { col: 'number', ascending: true } };
const started = Date.now();
const res = await fetch(`${base}/api/db?op=${encodeURIComponent(JSON.stringify(op))}`, { headers: { Accept: 'application/json' } });
const text = await res.text();
if (!res.ok) {
  console.error(`HTTP ${res.status} from ${base}/api/db`);
  process.exit(1);
}
console.log(`Downloaded ${text.length.toLocaleString('en-IN')} bytes of pins from ${base} in ${Date.now() - started} ms`);

const dir = mkdtempSync(join(tmpdir(), 'mappingg-data-'));
const file = join(dir, 'pins.json');
writeFileSync(file, text);
try {
  // Jest's own entry point through this Node: no shell, and the same on Windows and macOS.
  const jestBin = fileURLToPath(new URL('../node_modules/jest/bin/jest.js', import.meta.url));
  const jest = spawnSync(process.execPath, [jestBin, '--selectProjects', 'native', '--testPathPatterns', 'liveData', '--verbose'], {
    stdio: 'inherit',
    env: { ...process.env, MAPPINGG_PINS_FILE: file },
  });
  process.exitCode = jest.status ?? 1;
} finally {
  rmSync(dir, { recursive: true, force: true });
}
