import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  snapScore, tierLabel, tierOf, compareBoard, rankBoards, predictPlacements, confidence, spread,
  encodePlacements, decodePlacements, profile, inGroup, MIN_SHARED,
} from '../src/lib/scoring.js';
import { buildCatalog, normalizer, classifyBoard, DEFAULT_RULES } from '../scripts/lib/catalog.mjs';

// A board whose 0..100 values are given directly.
const board = (id, vals, extra = {}) => ({ id, scores: Object.fromEntries(Object.entries(vals).map(([m, v]) => [m, [v, v]])), ...extra });
const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test('snap only right at the middle of a tier; lines never snap', () => {
  assert.deepEqual(snapScore(71.5), { score: 70, snapped: 70 });
  assert.deepEqual(snapScore(88.2), { score: 90, snapped: 90 });
  assert.deepEqual(snapScore(73), { score: 73, snapped: null });
  assert.deepEqual(snapScore(80.9), { score: 80.9, snapped: null }); // on the S/A line: stays put
  assert.equal(snapScore(150).score, 100);
});

test('tiers, including on-the-line labels', () => {
  assert.equal(tierLabel(95), 'S');
  assert.equal(tierLabel(80), 'S/A');
  assert.equal(tierLabel(78), 'S/A');
  assert.equal(tierLabel(76), 'A');
  assert.equal(tierLabel(21.5), 'C/D');
  assert.equal(tierOf(80), 'S');
  assert.equal(tierOf(50), 'B');
  assert.equal(tierLabel(5), 'D');
});

test('same shape = full match; reversed = negative', () => {
  const you = { a: 90, b: 70, c: 50, d: 30, e: 10 };
  const same = compareBoard(you, board('x', { a: 95, b: 85, c: 75, d: 65, e: 55 })); // same gaps, other scale
  close(same.r, 1);
  close(same.score, confidence(5));
  close(same.b, 2); // their 10-point steps are your 20-point steps
  const rev = compareBoard(you, board('y', { a: 1, b: 20, c: 50, d: 80, e: 99 }));
  assert.ok(rev.r < -0.99);
  assert.equal(rev.conflicts.length, 10);
});

test('gaps matter: same order, different spacing', () => {
  const you = { a: 95, b: 90, c: 30, d: 25 };                     // two close pairs, far apart
  const likeYou = board('like', { a: 90, b: 88, c: 40, d: 38 });
  const evenSteps = board('even', { a: 90, b: 70, c: 50, d: 30 }); // same order, even gaps
  const [first, second] = rankBoards(you, [evenSteps, likeYou]);
  assert.equal(first.boardId, 'like');
  assert.ok(first.r > second.r);
  assert.equal(first.agree, second.agree); // a rank-only score would call them equal
});

test('needs 4 shared models and some spread', () => {
  assert.equal(compareBoard({ a: 90, b: 50, c: 10 }, board('x', { a: 1, b: 2, c: 3 })).valid, false);
  const flat = compareBoard({ a: 60, b: 60, c: 60, d: 60 }, board('x', { a: 1, b: 2, c: 3, d: 4 }));
  assert.equal(flat.valid, false);
  assert.equal(flat.reason, 'flat');
  assert.ok(spread([60, 60, 61]) < 1);
});

test('boards sharing 4-5 of your models are compared but not ranked', () => {
  const you = { a: 95, b: 80, c: 65, d: 50, e: 35, f: 20 };
  const five = board('five', { a: 95, b: 80, c: 65, d: 50, e: 35 });            // perfect, 5 shared
  const six = board('six', { a: 90, b: 60, c: 85, d: 30, e: 55, f: 25 });        // r = 0.78, 6 shared
  assert.equal(MIN_SHARED, 6);
  const [first, second] = rankBoards(you, [five, six]);
  assert.equal(first.boardId, 'six');
  assert.equal(first.ranked, true);
  assert.equal(second.boardId, 'five');
  assert.equal(second.valid, true);
  assert.equal(second.ranked, false);
  assert.ok(second.score > first.score); // the better raw match still sits below a ranked board
});

test('more shared models rank higher when correlation is equal', () => {
  const you = { a: 90, b: 70, c: 50, d: 30, e: 10 };
  const four = board('four', { a: 90, b: 70, c: 50, d: 30 });
  const five = board('five', { a: 90, b: 70, c: 50, d: 30, e: 10 });
  assert.equal(rankBoards(you, [four, five])[0].boardId, 'five');
});

test('predictions map agreeing boards onto your scale and ignore disagreeing ones', () => {
  const you = { a: 90, b: 70, c: 50, d: 30 };
  const boards = [
    board('b1', { a: 95, b: 85, c: 75, d: 65, z: 90 }), // yours = 2v - 100, so z -> 80
    board('b2', { a: 95, b: 85, c: 75, d: 65, z: 90 }),
    board('b3', { a: 95, b: 85, c: 75, d: 65, z: 90 }),
    board('anti', { a: 10, b: 30, c: 50, d: 70, z: 0 }), // reversed: must not drag z down
  ];
  const pred = predictPlacements(rankBoards(you, boards), boards);
  close(pred.get('z').score, 80, 1e-6);
  assert.equal(pred.get('z').boards, 3);
});

test('profile: headline is the dimension of the best ranked board; main use only picks capability boards', () => {
  const you = { a: 90, b: 75, c: 60, d: 45, e: 30, f: 15 };
  const boards = [
    board('fast', { a: 95, b: 80, c: 65, d: 50, e: 35, f: 20 }, { dim: 'speed', area: null }),
    board('web', { a: 80, b: 90, c: 60, d: 50, e: 20, f: 30 }, { dim: 'capability', area: 'frontend' }),
    board('math', { a: 70, b: 80, c: 90, d: 40, e: 30, f: 20 }, { dim: 'capability', area: 'math' }),
    board('cheap', { a: 10, b: 20, c: 30, d: 40, e: 50, f: 60 }, { dim: 'cost', area: null }),
    board('few', { a: 90, b: 75, c: 60, d: 45 }, { dim: 'behavior', area: null }), // 4 shared: not ranked
  ];
  const results = rankBoards(you, boards);
  const p = profile(results, boards);
  assert.equal(p.top.boardId, 'fast');
  assert.equal(p.dim, 'speed');
  assert.deepEqual(p.dims.map((d) => [d.dim, d.best.boardId]), [['capability', 'web'], ['speed', 'fast'], ['cost', 'cheap']]);
  assert.ok(p.dims.find((d) => d.dim === 'cost').best.r < 0);
  assert.deepEqual(p.inUse, []);
  const withUse = profile(results, boards, { use: 'math' });
  assert.equal(withUse.dim, 'speed'); // declaring a use doesn't change the headline
  assert.deepEqual(withUse.inUse.map((r) => r.boardId), ['math']);
  assert.ok(inGroup(boards[1], 'capability') && inGroup(boards[1], 'frontend') && inGroup(boards[1], 'all'));
  assert.ok(!inGroup(boards[0], 'frontend') && inGroup(boards[0], 'speed'));
});

test('classifyBoard: dimensions, then capability areas', () => {
  const c = (name, category, extra = {}) => classifyBoard({ name, category, sourceId: 'x', ...extra });
  assert.deepEqual(c('Output Speed', 'speed'), { dim: 'speed', area: null });
  assert.deepEqual(c('Blended Price', 'cost'), { dim: 'cost', area: null });
  assert.deepEqual(c('Uptime (7d)', 'reliability'), { dim: 'reliability', area: null });
  assert.deepEqual(c('EQ-Bench 4', 'behavior'), { dim: 'behavior', area: null });
  // safety: refusal / cheating rates are behavior; security work in code is capability
  assert.equal(c('CWE-Bench Refusal Rate', 'safety', { categories: ['safety'] }).dim, 'behavior');
  assert.equal(c('CyberBench v1.1', 'safety', { categories: ['safety', 'coding', 'agentic'] }).dim, 'capability');
  assert.equal(c('Arena WebDev', 'coding').area, 'frontend');
  assert.equal(c('HII', 'preference', { sourceId: 'designarena-hii' }).area, 'frontend'); // matched by source
  assert.equal(c('SWE-bench Verified', 'coding').area, 'backend');
  assert.equal(c('Terminal-Bench 2.1', 'agentic').area, 'backend');
  assert.equal(c('FrontierCode 2.0', 'coding').area, 'backend');      // other coding boards
  assert.equal(c('Mazur Writing', 'creative').area, 'writing');
  assert.equal(c('SpectroBench', 'creative', { categories: ['creative', 'knowledge'] }).area, 'knowledge');
  assert.equal(c('SlopCodeBench', 'coding').area, 'backend');          // "slop" alone isn't writing
  assert.equal(c('FM Tier 4', 'math').area, 'math');
  assert.equal(c('SimpleQA', 'knowledge').area, 'knowledge');
  assert.equal(c('Short answer quiz', 'reasoning').area, 'other');     // "answer" is not "swe"
  assert.equal(c('Arena Text', 'preference').area, 'other');
});

test('share encoding round-trips', () => {
  const placed = { 'gpt-6.1-sol': { score: 80, x: 0.25 }, 'claude-opus-5.5': { score: 63.27, x: 0.5 } };
  assert.deepEqual(decodePlacements(encodePlacements(placed)), { 'gpt-6.1-sol': { score: 80, x: 0.25 }, 'claude-opus-5.5': { score: 63.3, x: 0.5 } });
});

test('normalizer puts every unit on 0..100', () => {
  assert.equal(normalizer({ unit: 'percent' }, [10, 90]).map(42), 42);
  assert.equal(normalizer({ unit: 'percent', higherIsBetter: false }, [10, 90]).map(30), 70);
  assert.equal(normalizer({ unit: 'elo', normalization: { kind: 'linear', min: 500, max: 2500 } }, [1000]).map(1500), 50);
  const elo = normalizer({ unit: 'elo' }, [1400, 1500, 1600]);
  assert.equal(elo.method, 'elo');
  close(elo.map(1500), 50);
  close(elo.map(1900), 100 / (1 + 10 ** (-1)));
  const lop = normalizer({ unit: 'usd' }, [1, 10, 20, 30, 10000]);
  assert.equal(lop.method, 'log-range');
  assert.ok(lop.map(30) > 30); // the 10000 outlier no longer squashes everyone else to ~0
});

test('catalog drops stale boards, keeps fresh ones in any unit; price boards stay out of the model pool', () => {
  const models = ['claude-opus-5.5', 'm1', 'm2', 'm3', 'm4', 'm5'].map((id) => ({ id, name: id, labId: 'anthropic', kind: 'llm', releaseDate: '2026-06-01' }));
  const variants = models.map((m) => ({ id: `${m.id}@high`, modelId: m.id }));
  const bench = (id, extra = {}) => ({ id, name: id, sourceId: 's', url: 'https://example.org/x', unit: 'percent', higherIsBetter: true, category: 'coding', ...extra });
  const obs = (b, ids) => ids.map((id, i) => ({ benchmarkId: b, variantId: `${id}@high`, value: i + 1 }));
  const ids = models.map((m) => m.id);
  const snapshot = {
    date: '2026-12-17', labs: [{ id: 'anthropic', name: 'Anthropic', color: '#000' }], models, variants,
    benchmarks: [bench('fresh'), bench('stale'), bench('cost', { category: 'cost', unit: 'usd', higherIsBetter: false }), bench('earnings', { category: 'agentic', unit: 'usd' })],
    observations: [...obs('fresh', ids), ...obs('stale', ids.slice(1)), ...obs('cost', ids), ...obs('earnings', ids)],
  };
  const c = buildCatalog(snapshot, { ...DEFAULT_RULES, minBoardsPerModel: 1 });
  assert.deepEqual(c.boards.map((b) => b.id).sort(), ['cost', 'earnings', 'fresh']);
  const reasons = Object.fromEntries(c.excluded.list.map((e) => [e.id, e.reason]));
  assert.match(reasons.stale, /stale/);
  const byId = Object.fromEntries(c.boards.map((b) => [b.id, b]));
  assert.deepEqual([byId.cost.dim, byId.fresh.dim, byId.fresh.area], ['cost', 'capability', 'backend']);
  assert.equal(byId.cost.scores['claude-opus-5.5'][1], 100); // cheapest (lowest $) = best
  assert.equal(c.models[0].logo, 'claude-color');
  assert.equal(c.models.find((m) => m.id === 'm1').boards, 2); // fresh + earnings; the price board doesn't count
  assert.equal(c.boards[0].host, 'example.org');
  // a model only price boards cover never enters the pool
  const c2 = buildCatalog(snapshot, { ...DEFAULT_RULES, minBoardsPerModel: 3 });
  assert.equal(c2.models.length, 0);
});
