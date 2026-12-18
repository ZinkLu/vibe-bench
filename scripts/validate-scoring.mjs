#!/usr/bin/env node
// Offline check of the scoring on the real catalog (a dev tool; the site doesn't use it).
//
// A simulated user has the taste of one real board A. A and its whole family are removed from the
// pool, so no copy of the answer is left. The user places n recent, well-covered models with some
// noise. We then measure:
//   1. prediction: how well each method orders the models the user did NOT place (vs A), and for
//      the shipped variants how often the predicted tier is the one the user would have picked
//   2. top board:  how close the board shown as "most like you" is to A
//
//   node scripts/validate-scoring.mjs            (TRIALS=400 by default; CATALOG=path for another catalog)
import { readFile } from 'node:fs/promises';
import { rankBoards, predictPlacements, predictionBoards, profile, tierOf, MIN_SHARED } from '../src/lib/scoring.js';

const catalog = JSON.parse(await readFile(process.env.CATALOG ?? new URL('../public/data/catalog.json', import.meta.url)));
const TRIALS = Number(process.env.TRIALS ?? 400);

let seed = 12345;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-12)) * Math.cos(2 * Math.PI * rand());
const pick = (arr, k) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, k);
};
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
function pearson(x, y) {
  const mx = mean(x);
  const my = mean(y);
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < x.length; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0;
}
function ranks(x) {
  const o = x.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]);
  const r = Array(x.length);
  for (let i = 0; i < o.length;) {
    let j = i;
    while (j + 1 < o.length && o[j + 1][0] === o[i][0]) j++;
    for (let k = i; k <= j; k++) r[o[k][1]] = (i + j) / 2;
    i = j + 1;
  }
  return r;
}
const spearman = (x, y) => pearson(ranks(x), ranks(y));
const family = (b) => b.parent ?? b.id;

const popular = new Set(catalog.models.filter((m) => m.featured).map((m) => m.id));
const personas = catalog.boards.filter((b) => Object.keys(b.scores).filter((id) => popular.has(id)).length >= 20);

// ---- baselines: the previous version of the site, and "just average everything" ----
function previousSite(pl, boards, targets) {
  const pctOf = new Map();
  const pct = (b, id) => {
    if (!pctOf.has(b.id)) {
      const vals = Object.values(b.scores).map((x) => x[1]);
      pctOf.set(b.id, (v) => (vals.filter((x) => x < v).length + (vals.filter((x) => x === v).length) / 2) / vals.length * 100);
    }
    return pctOf.get(b.id)(b.scores[id][1]);
  };
  const weight = new Map(boards.map((b) => {
    const ids = Object.keys(pl).filter((id) => b.scores[id]);
    let agree = 0, pairs = 0;
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const du = pl[ids[i]] - pl[ids[j]];
      const dv = b.scores[ids[i]][1] - b.scores[ids[j]][1];
      if (Math.abs(du) < 1 || dv === 0) continue;
      pairs++;
      if (Math.sign(du) === Math.sign(dv)) agree++;
    }
    return [b.id, ids.length >= 3 && pairs >= 3 ? agree / pairs : 0.5];
  }));
  return targets.map((id) => {
    let s = 0, w = 0, k = 0;
    for (const b of boards) {
      if (!b.scores[id]) continue;
      s += weight.get(b.id) * pct(b, id); w += weight.get(b.id); k++;
    }
    return k >= 5 && w > 0 ? s / w : null;
  });
}
const consensus = (pl, boards, targets) => targets.map((id) => {
  const vs = boards.map((b) => b.scores[id]?.[1]).filter((x) => x !== undefined);
  return vs.length >= 5 ? mean(vs) : null;
});
const shipped = (opts, { everyBoard = false } = {}) => {
  const fn = (pl, boards, targets) => {
    const results = rankBoards(pl, boards);
    const from = everyBoard ? boards : predictionBoards(boards, profile(results, boards).dim);
    const pred = predictPlacements(results, from, opts);
    return targets.map((id) => pred.get(id)?.score ?? null);
  };
  fn.yourScale = true; // predictions are on the user's 0..100 scale, so tiers can be checked
  return fn;
};
const methods = {
  'previous site (rank match% x percentile)': previousSite,
  'consensus (plain average of all boards)': consensus,
  'shipped (gap-aware, spread-matching, family-weighted)': shipped({}),
  'same, only boards sharing >= 6 models': shipped({ minShared: MIN_SHARED }),
  'same, speed/cost boards for everyone': shipped({}, { everyBoard: true }),
  'same, least-squares map per board': shipped({ map: 'ls' }),
  'same, no family weighting': shipped({ familyWeight: false }),
};

for (const n of [6, 8]) for (const sigma of [6, 15]) {
  const acc = Object.fromEntries(Object.keys(methods).map((k) => [k, []]));
  const tierAcc = Object.fromEntries(Object.keys(methods).map((k) => [k, { hit: 0, n: 0, err: 0, ratio: [] }]));
  const top = { 'all boards': [], 'main boards only': [], 'all boards, 4-5 shared models allowed': [] };
  for (let t = 0; t < TRIALS; t++) {
    const A = personas[Math.floor(rand() * personas.length)];
    const pool = catalog.boards.filter((b) => family(b) !== family(A));
    const placedIds = pick(Object.keys(A.scores).filter((id) => popular.has(id)), n);
    const tv = placedIds.map((id) => A.scores[id][1]);
    const m = mean(tv);
    const sd = Math.sqrt(mean(tv.map((x) => (x - m) ** 2))) || 1;
    const pl = Object.fromEntries(placedIds.map((id, i) => [id, Math.max(3, Math.min(97, 50 + 20 * (tv[i] - m) / sd + sigma * gauss()))]));
    const targets = Object.keys(A.scores).filter((id) => !(id in pl));
    const truth = targets.map((id) => A.scores[id][1]);
    // where the user would have put each unplaced model, without noise
    const truthU = truth.map((v) => Math.max(0, Math.min(100, 50 + (20 * (v - m)) / sd)));
    for (const [name, fn] of Object.entries(methods)) {
      const pred = fn(pl, pool, targets);
      const idx = pred.map((x, i) => (x === null ? -1 : i)).filter((i) => i >= 0);
      if (idx.length < 8) continue;
      acc[name].push(spearman(idx.map((i) => pred[i]), idx.map((i) => truth[i])));
      if (fn.yourScale) {
        const ta = tierAcc[name];
        for (const i of idx) { ta.n++; ta.err += Math.abs(pred[i] - truthU[i]); if (tierOf(pred[i]) === tierOf(truthU[i])) ta.hit++; }
        const sdOf = (xs) => { const mm = mean(xs); return Math.sqrt(mean(xs.map((x) => (x - mm) ** 2))); };
        ta.ratio.push(sdOf(idx.map((i) => pred[i])) / (sdOf(idx.map((i) => truthU[i])) || 1));
      }
    }
    const byId = new Map(pool.map((b) => [b.id, b]));
    const all = rankBoards(pl, pool).filter((r) => r.valid);
    const ranked = all.filter((r) => r.ranked);
    const loose = [...all].sort((x, y) => y.score - x.score || y.n - x.n);
    for (const [name, list] of [['all boards', ranked], ['main boards only', ranked.filter((r) => !byId.get(r.boardId).parent)], ['all boards, 4-5 shared models allowed', loose]]) {
      if (!list.length) continue;
      const B = byId.get(list[0].boardId);
      const common = Object.keys(B.scores).filter((id) => A.scores[id]);
      if (common.length >= 8) top[name].push(pearson(common.map((id) => B.scores[id][1]), common.map((id) => A.scores[id][1])));
    }
  }
  console.log(`\nplace ${n} models, noise ±${sigma} points (${TRIALS} simulated users)`);
  for (const [name, xs] of Object.entries(acc)) {
    const ta = tierAcc[name];
    const extra = ta.n ? `  same tier ${(100 * ta.hit / ta.n).toFixed(0)}%  avg error ${(ta.err / ta.n).toFixed(1)} pts  spread vs truth ${mean(ta.ratio).toFixed(2)}` : '';
    console.log(`  predict unplaced  ${name.padEnd(44)} spearman ${mean(xs).toFixed(3)}${extra}`);
  }
  for (const [name, xs] of Object.entries(top)) console.log(`  "most like you" from ${name.padEnd(38)} corr. with real taste ${mean(xs).toFixed(3)}`);
}
