#!/usr/bin/env node
// Fetches the Priors open snapshot and writes public/data/catalog.json.
// Usage: node scripts/build-data.mjs [--input snapshot.json] [--out public/data/catalog.json]
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCatalog } from './lib/catalog.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SNAPSHOT_URL = 'https://mypriors.com/api/snapshot';

function arg(name) {
  const i = process.argv.indexOf(name);
  return i > -1 ? process.argv[i + 1] : undefined;
}

const input = arg('--input');
const out = resolve(root, arg('--out') ?? 'public/data/catalog.json');

let raw;
if (input) {
  raw = JSON.parse(await readFile(input, 'utf8'));
} else {
  const res = await fetch(SNAPSHOT_URL, { headers: { 'user-agent': 'rank-your-benchmark/0.1' } });
  if (!res.ok) throw new Error(`snapshot fetch failed: HTTP ${res.status}`);
  raw = await res.json();
}
const snapshot = raw.snapshot ?? raw;
const catalog = buildCatalog(snapshot);

await mkdir(dirname(out), { recursive: true });
await writeFile(out, JSON.stringify(catalog));
console.log(`snapshot ${snapshot.date}: ${catalog.boards.length} boards, ${catalog.models.length} models -> ${out}`);
for (const [reason, n] of Object.entries(catalog.excluded.counts)) console.log(`  excluded ${n} (${reason})`);
