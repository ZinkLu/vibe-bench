// Turns a Priors open-data snapshot (https://mypriors.com/tools) into the
// compact catalog the web app reads: fresh boards, the models people can
// place, and every board's scores on a common 0..100 scale.

export const DEFAULT_RULES = {
  // Freshness: a board must include at least one Claude Opus 5 or GPT-6 family model.
  anchorPattern: '^(claude-opus-5|gpt-6)',
  excludeCategories: [],
  // Boards that measure price, speed or uptime. They are compared like any other board (as their own
  // dimensions), but don't decide which models are in the pool: almost every hosted model has a price.
  practicalCategories: ['cost', 'speed', 'reliability'],
  minModelsPerBoard: 5,
  modelsReleasedSince: '2025-07-01',
  minBoardsPerModel: 8,
  newDays: 30,             // "NEW" badge
  featuredDays: 120,       // default pool: models from the last 120 days...
  featuredMinBoards: 60,   // ...that many boards cover (a proxy for "people actually use it"),
  newMinBoards: 30,        // ...or brand-new ones that already have this many
  skewRatio: 3,            // unscaled boards this lopsided are put on a log scale first
  minBoardSpread: 1.5,     // boards whose 0..100 values barely move (std) are dropped
  duplicateR: 0.995,       // two boards this correlated on >= 8 shared models are the same data
  aggregatorSources: ['boggs', 'benchmarkheaven'], // re-publish other boards; the original wins a duplicate
};

// Logo per lab (files in public/logos, from @lobehub/icons, MIT). Unlisted labs get a monogram.
const LAB_LOGOS = {
  anthropic: 'claude-color', openai: 'openai', google: 'gemini-color', xai: 'grok', meta: 'meta-color',
  deepseek: 'deepseek-color', alibaba: 'qwen-color', moonshot: 'kimi-color', zhipu: 'zhipu-color',
  minimax: 'minimax-color', mistral: 'mistral-color', xiaomi: 'xiaomimimo', nvidia: 'nvidia-color',
  amazon: 'aws-color', ai2: 'ai2-color', stepfun: 'stepfun-color', upstage: 'upstage-color', ibm: 'ibm',
  'liquid-ai': 'liquid', tencent: 'hunyuan-color', inception: 'inception', 'ant-group': 'ling-color',
  bytedance: 'bytedance-color', baidu: 'wenxin-color', reflection: 'reflection-color', 'lg-ai-research': 'lg-color',
  meituan: 'longcat-color', kuaishou: 'kwaipilot-color', arcee: 'arcee-color', cohere: 'cohere-color',
  fireworks: 'fireworks-color',
};

export function logoFor(model) {
  if (model.labId === 'google' && /gemma/i.test(model.name)) return 'gemma-color';
  return LAB_LOGOS[model.labId] ?? null;
}

// What a board measures, so results can be grouped the way people differ:
//   dim   capability | speed | cost | behavior | reliability
//   area  for capability boards only: frontend | backend | writing | math | knowledge | other
// Name and source keywords first, then the board's Priors category. Rough on purpose: a few boards
// land in a neighbouring area, which the results treat as a coarse grouping anyway.
const DIM_OF_CATEGORY = { speed: 'speed', cost: 'cost', reliability: 'reliability', behavior: 'behavior' };
const FRONTEND_RE = /webdev|design|website|three\.?js|\b3d\b|voxel|svg|frontend|\bui\b|gamefeel|minebench|react native|code2video|clutter/;
const BACKEND_RE = /terminal|swe\b|shell|kernel|programbench|cursorbench|code migration|srebench|agent arena/;
const WRITING_RE = /writing|eq-bench|longform|mazur|slop index/;
const MATH_RE = /math|aime|hmmt|\bimo\b/;

export function classifyBoard(bench) {
  const cats = bench.categories ?? [bench.category];
  if (DIM_OF_CATEGORY[bench.category]) return { dim: DIM_OF_CATEGORY[bench.category], area: null };
  // "Safety" mixes refusal, cheating and hijacking rates (behavior) with security work in code (capability).
  if (bench.category === 'safety' && !cats.includes('coding')) return { dim: 'behavior', area: null };
  const name = String(bench.name ?? '').toLowerCase();
  const text = `${name} ${bench.sourceId ?? ''}`.toLowerCase();
  let area = 'other';
  if (FRONTEND_RE.test(text)) area = 'frontend';
  else if (BACKEND_RE.test(text)) area = 'backend';
  else if ((bench.category === 'creative' && !cats.includes('knowledge')) || WRITING_RE.test(name)) area = 'writing';
  else if (bench.category === 'math' || MATH_RE.test(name)) area = 'math';
  else if (cats.includes('knowledge')) area = 'knowledge';
  else if (bench.category === 'coding') area = 'backend';
  return { dim: 'capability', area };
}

const clamp = (x) => Math.max(0, Math.min(100, x));
const slog = (v) => Math.sign(v) * Math.log1p(Math.abs(v));
function median(xs) {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

// Put one board on a 0..100 "percent-like" scale, higher = better.
//   percent           as published
//   scale             the board's own published range (e.g. AA's 500-2500 Elo)
//   elo               win rate against the board's median model
//   range / log-range min-max over current models (log first when very lopsided)
export function normalizer(bench, rawValues, rules = DEFAULT_RULES) {
  const lowerIsBetter = bench.higherIsBetter === false;
  const n = bench.normalization;
  let f;
  let method;
  if (bench.unit === 'percent') {
    f = (v) => v;
    method = 'percent';
  } else if (n && n.kind === 'linear' && n.max > n.min) {
    f = (v) => ((v - n.min) / (n.max - n.min)) * 100;
    method = 'scale';
  } else if (bench.unit === 'elo') {
    const med = median(rawValues);
    f = (v) => 100 / (1 + 10 ** ((med - v) / 400));
    method = 'elo';
  } else {
    const lo = Math.min(...rawValues);
    const hi = Math.max(...rawValues);
    const med = median(rawValues);
    const up = hi - med;
    const down = med - lo;
    const skewed = up > 0 && down > 0 && (up / down > rules.skewRatio || down / up > rules.skewRatio);
    const g = skewed ? slog : (v) => v;
    const [glo, ghi] = [g(lo), g(hi)];
    f = ghi > glo ? (v) => ((g(v) - glo) / (ghi - glo)) * 100 : () => 50;
    method = skewed ? 'log-range' : 'range';
  }
  return { method, map: (v) => (lowerIsBetter ? 100 - clamp(f(v)) : clamp(f(v))) };
}

function std(xs) {
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length);
}

const daysBefore = (isoDate, days) => new Date(Date.parse(isoDate) - days * 864e5).toISOString().slice(0, 10);

function hostOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return null; }
}

function pearson(x, y) {
  const n = x.length;
  let mx = 0;
  let my = 0;
  for (let i = 0; i < n; i++) { mx += x[i]; my += y[i]; }
  mx /= n; my /= n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (x[i] - mx) * (y[i] - my);
    sxx += (x[i] - mx) ** 2;
    syy += (y[i] - my) ** 2;
  }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0;
}

// The same data published twice (an aggregator's copy, or v4.0 vs v4.1 of one benchmark) would
// count twice. Keep one: the original over an aggregator copy, then the board with more models,
// then the later version.
function dropDuplicates(boards, rules, excluded) {
  const family = (b) => b.parent ?? b.id;
  const hasChildren = new Set(boards.filter((b) => b.parent).map((b) => b.parent));
  const rank = (b) => [
    hasChildren.has(b.id) ? 1 : 0,
    rules.aggregatorSources.includes(b.source) ? 0 : 1,
    Object.keys(b.scores).length,
    b.lastUpdated ?? '',
    b.id,
  ];
  const better = (a, b) => {
    const [ra, rb] = [rank(a), rank(b)];
    for (let i = 0; i < ra.length; i++) if (ra[i] !== rb[i]) return ra[i] > rb[i];
    return true;
  };
  const pairs = [];
  for (let i = 0; i < boards.length; i++) {
    for (let j = i + 1; j < boards.length; j++) {
      const [a, b] = [boards[i], boards[j]];
      if (family(a) === family(b)) continue;
      const ids = Object.keys(a.scores).filter((id) => id in b.scores);
      if (ids.length < 8) continue;
      const r = pearson(ids.map((id) => a.scores[id][1]), ids.map((id) => b.scores[id][1]));
      if (r >= rules.duplicateR) pairs.push([r, a, b]);
    }
  }
  pairs.sort((x, y) => y[0] - x[0]);
  const dropped = new Set();
  for (const [, a, b] of pairs) {
    if (dropped.has(a.id) || dropped.has(b.id)) continue;
    const [keep, drop] = better(a, b) ? [a, b] : [b, a];
    dropped.add(drop.id);
    excluded.push({ id: drop.id, name: drop.name, reason: 'duplicate', of: keep.id });
  }
  return boards.filter((b) => !dropped.has(b.id));
}

export function buildCatalog(snapshot, rules = DEFAULT_RULES) {
  const anchor = new RegExp(rules.anchorPattern);
  const variantModel = new Map(snapshot.variants.map((v) => [v.id, v.modelId]));
  const benchById = new Map(snapshot.benchmarks.map((b) => [b.id, b]));
  const modelById = new Map(snapshot.models.map((m) => [m.id, m]));
  const today = snapshot.date ?? new Date().toISOString().slice(0, 10);

  // Best measured value per (board, model) across efforts/configurations.
  const values = new Map();
  for (const o of snapshot.observations) {
    const b = benchById.get(o.benchmarkId);
    const modelId = variantModel.get(o.variantId);
    if (!b || !modelId || typeof o.value !== 'number' || !Number.isFinite(o.value)) continue;
    let byModel = values.get(b.id);
    if (!byModel) values.set(b.id, (byModel = new Map()));
    const prev = byModel.get(modelId);
    const lowerIsBetter = b.higherIsBetter === false;
    if (prev === undefined || (lowerIsBetter ? o.value < prev : o.value > prev)) byModel.set(modelId, o.value);
  }

  const excluded = [];
  const fresh = [];
  for (const b of snapshot.benchmarks) {
    const byModel = values.get(b.id);
    let reason = null;
    if (b.stoppedPublishing) reason = 'stopped publishing';
    else if (rules.excludeCategories.includes(b.category)) reason = 'not a quality measure';
    else if (!byModel || byModel.size < rules.minModelsPerBoard) reason = 'too few models';
    else if (![...byModel.keys()].some((id) => anchor.test(id))) reason = 'stale: no Opus 5 / GPT-6';
    if (reason) excluded.push({ id: b.id, name: b.name, reason });
    else fresh.push(b);
  }

  // Models people can place: recent LLMs that enough fresh quality boards cover.
  const practical = (b) => (rules.practicalCategories ?? []).includes(b.category);
  const coverage = new Map();
  for (const b of fresh) {
    if (practical(b)) continue;
    for (const id of values.get(b.id).keys()) coverage.set(id, (coverage.get(id) ?? 0) + 1);
  }
  const catalogIds = new Set(
    [...coverage]
      .filter(([id, n]) => {
        const m = modelById.get(id);
        return m && m.kind === 'llm' && m.releaseDate && m.releaseDate >= rules.modelsReleasedSince && n >= rules.minBoardsPerModel;
      })
      .map(([id]) => id),
  );

  let boards = [];
  for (const b of fresh) {
    const entries = [...values.get(b.id)].filter(([id]) => catalogIds.has(id));
    if (entries.length < rules.minModelsPerBoard) {
      excluded.push({ id: b.id, name: b.name, reason: 'too few current models' });
      continue;
    }
    const norm = normalizer(b, entries.map(([, v]) => v), rules);
    const scores = {};
    for (const [id, v] of entries) scores[id] = [Math.round(v * 1000) / 1000, Math.round(norm.map(v) * 10) / 10];
    const normed = Object.values(scores).map(([, v]) => v);
    if (new Set(normed).size < 3 || std(normed) < rules.minBoardSpread) {
      excluded.push({ id: b.id, name: b.name, reason: 'no spread' });
      continue;
    }
    boards.push({
      id: b.id,
      name: b.name,
      shortName: b.shortName ?? b.name,
      source: b.sourceId,
      host: hostOf(b.url),
      url: b.url,
      category: b.category,
      categories: b.categories ?? [b.category],
      unit: b.unit,
      higherIsBetter: b.higherIsBetter !== false,
      norm: norm.method,
      community: b.sourceId === 'priorsbench',
      description: b.description,
      lastUpdated: b.lastUpdated ?? null,
      parent: b.variantOf ?? null,
      ...classifyBoard(b),
      scores,
    });
  }
  boards = dropDuplicates(boards, rules, excluded);

  const normsByModel = new Map();
  for (const b of boards) {
    if (practical(b)) continue;
    for (const id of Object.keys(b.scores)) normsByModel.set(id, (normsByModel.get(id) ?? 0) + 1);
  }
  const newSince = daysBefore(today, rules.newDays);
  const featuredSince = daysBefore(today, rules.featuredDays);
  const models = [...catalogIds].map((id) => {
    const m = modelById.get(id);
    const n = normsByModel.get(id) ?? 0;
    const isNew = m.releaseDate >= newSince;
    return {
      id,
      name: m.name,
      lab: m.labId,
      releaseDate: m.releaseDate,
      logo: logoFor(m),
      openWeights: m.openWeights ?? null,
      boards: n,
      isNew,
      featured: m.releaseDate >= featuredSince && (n >= rules.featuredMinBoards || (isNew && n >= rules.newMinBoards)),
    };
  }).filter((m) => m.boards >= rules.minBoardsPerModel)
    .sort((a, b) => b.releaseDate.localeCompare(a.releaseDate) || b.boards - a.boards);

  const usedLabs = new Set(models.map((m) => m.lab));
  const labs = Object.fromEntries((snapshot.labs ?? []).filter((l) => usedLabs.has(l.id)).map((l) => [l.id, { name: l.name, color: l.color }]));

  return {
    generatedAt: new Date().toISOString(),
    source: { name: 'Priors open data', url: 'https://mypriors.com/tools', snapshotDate: snapshot.date ?? null },
    rules,
    labs,
    models,
    boards,
    excluded: {
      counts: excluded.reduce((acc, e) => ((acc[e.reason] = (acc[e.reason] ?? 0) + 1), acc), {}),
      list: excluded,
    },
  };
}
