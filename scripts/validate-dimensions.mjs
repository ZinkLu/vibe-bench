#!/usr/bin/env node
// Offline check of the grouped headline on the real catalog (a dev tool; the site doesn't use it).
//
// A simulated user has the taste of one real board A and places n popular models with noise. Two cases:
//   exists   A is in the pool: some board measures exactly what you care about
//   related  A and its family are removed: only boards like it remain
// We measure:
//   1. how often the headline dimension (the dimension of the best ranked board) is A's dimension
//   2. for capability users, how often the best ranked capability board is in A's area
//      (frontend, backend...), next to the share of ranked capability boards in that area (chance)
//
//   node scripts/validate-dimensions.mjs            (TRIALS=30 per persona by default; CATALOG=path)
import { readFile } from 'node:fs/promises';
import { rankBoards, profile, USES } from '../src/lib/scoring.js';

const catalog = JSON.parse(await readFile(process.env.CATALOG ?? new URL('../public/data/catalog.json', import.meta.url)));
const TRIALS = Number(process.env.TRIALS ?? 30);

let seed = 4242;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-12)) * Math.cos(2 * Math.PI * rand());
const pick = (arr, k) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, k);
};
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : '-');
const family = (b) => b.parent ?? b.id;

const popular = new Set(catalog.models.filter((m) => m.featured).map((m) => m.id));
const personas = catalog.boards.filter((b) => !b.parent && Object.keys(b.scores).filter((id) => popular.has(id)).length >= 15);

for (const n of [6, 8]) for (const scenario of ['exists', 'related']) {
  const sigma = 15;
  const dimHit = {};
  const areaHit = {};
  for (const A of personas) {
    const pool = scenario === 'exists' ? catalog.boards : catalog.boards.filter((b) => family(b) !== family(A));
    const byId = new Map(pool.map((b) => [b.id, b]));
    const cand = Object.keys(A.scores).filter((id) => popular.has(id));
    for (let t = 0; t < TRIALS; t++) {
      const ids = pick(cand, n);
      const tv = ids.map((id) => A.scores[id][1]);
      const m = mean(tv);
      const sd = Math.sqrt(mean(tv.map((x) => (x - m) ** 2))) || 1;
      const pl = Object.fromEntries(ids.map((id, i) => [id, Math.max(3, Math.min(97, 50 + (20 * (tv[i] - m)) / sd + sigma * gauss()))]));
      const results = rankBoards(pl, pool);
      const p = profile(results, pool);
      if (!p.top) continue;
      const d = (dimHit[A.dim] ??= [0, 0]);
      d[0] += p.dim === A.dim;
      d[1]++;
      if (A.dim !== 'capability' || !USES.includes(A.area)) continue;
      const cap = results.filter((r) => r.ranked && byId.get(r.boardId).dim === 'capability');
      if (!cap.length) continue;
      const a = (areaHit[A.area] ??= [0, 0, 0]);
      a[0] += byId.get(cap[0].boardId).area === A.area;
      a[1]++;
      a[2] += cap.filter((r) => byId.get(r.boardId).area === A.area).length / cap.length;
    }
  }
  console.log(`\nplace ${n} models, noise ±${sigma} points, ${scenario === 'exists' ? 'a board measuring exactly your taste exists' : 'only related boards (your board and its family removed)'}`);
  console.log('  headline dimension right   ' + Object.entries(dimHit).map(([k, [h, t]]) => `${k} ${pct(h, t)}`).join('  '));
  console.log('  best capability board in your area (chance)   '
    + Object.entries(areaHit).map(([k, [h, t, c]]) => `${k} ${pct(h, t)} (${pct(c, t)})`).join('  '));
}
