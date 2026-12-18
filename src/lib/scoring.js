// Pure scoring logic, shared by the page and the tests.
// placements: { modelId: score } where score is 0..100 (top of the tier board = 100).
// board.scores: { modelId: [rawValue, value0to100] } — every board on a common 0..100 scale.
//
// The choices below were checked with scripts/validate-scoring.mjs on the real catalog.

export const TIERS = ['S', 'A', 'B', 'C', 'D'];
export const TIER_LINES = [80, 60, 40, 20];       // S|A, A|B, B|C, C|D
export const TIER_CENTERS = [90, 70, 50, 30, 10]; // the middle of S, A, B, C, D
export const SNAP_RANGE = 2;                      // only right at a tier's middle (~2% of the board)
export const LINE_BAND = 3;                       // this close to a line, a model reads as "S/A"
export const MIN_COVERED = 4;               // a board must cover >= 4 of your models to be compared at all...
export const MIN_SHARED = 6;                // ...and >= 6 to be ranked: with 4 shared models an unrelated board
                                            // still reads r > 0.9 one time in 20, and there are 400+ boards.
export const MIN_SPREAD = 4;                // placements flatter than this (std, points) say nothing
export const MIN_BOARD_SPREAD = 1;          // ...and so do board scores that barely differ for your models
export const PREDICT_MIN_BOARDS = 3;        // a predicted placement needs >= 3 agreeing boards
const TIE_EPS = 1;                          // placements closer than this are a tie in pair counts

const clamp = (x) => Math.max(0, Math.min(100, x));
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

// Light snap to the middle of a tier, only when the drop is already very close to it.
// Lines never snap: sitting on a line ("between S and A") is a placement in its own right.
export function snapScore(raw, range = SNAP_RANGE) {
  const s = clamp(raw);
  for (const c of TIER_CENTERS) if (Math.abs(s - c) <= range) return { score: c, snapped: c };
  return { score: s, snapped: null };
}

export function tierOf(score) {
  for (const [i, line] of TIER_LINES.entries()) if (score >= line) return TIERS[i];
  return 'D';
}

// Like tierOf, but a placement on or near a line reads "S/A".
export function tierLabel(score) {
  for (const [i, line] of TIER_LINES.entries()) {
    if (Math.abs(score - line) <= LINE_BAND) return `${TIERS[i]}/${TIERS[i + 1]}`;
    if (score > line) return TIERS[i];
  }
  return 'D';
}

export function spread(values) {
  if (values.length < 2) return 0;
  const m = mean(values);
  return Math.sqrt(mean(values.map((v) => (v - m) ** 2)));
}

// More shared models = more trust. Used to rank boards and weight predictions.
export const confidence = (n) => (n >= 2 ? (n - 2) / (n - 1) : 0);

// One board vs your placements.
//   r      Pearson correlation of your placements and the board's 0..100 scores: pairwise
//          agreement where every pair counts by how big BOTH sides think the gap is.
//   score  r × confidence(n): what boards are ranked by.
//   a, b   least-squares map from the board's scale onto yours (yours ≈ a + b × board).
//   sa, sb the same map, but keeping the board's spread (matched to yours) instead of shrinking it by r.
export function compareBoard(placements, board) {
  const ids = Object.keys(placements).filter((id) => board.scores[id]);
  const n = ids.length;
  const base = { boardId: board.id, n };
  if (n < MIN_COVERED) return { ...base, valid: false, reason: 'coverage' };
  const u = ids.map((id) => placements[id]);
  const v = ids.map((id) => board.scores[id][1]);
  const mu = mean(u);
  const mv = mean(v);
  let suv = 0;
  let suu = 0;
  let svv = 0;
  for (let i = 0; i < n; i++) {
    suv += (u[i] - mu) * (v[i] - mv);
    suu += (u[i] - mu) ** 2;
    svv += (v[i] - mv) ** 2;
  }
  if (!suu) return { ...base, valid: false, reason: 'flat' };
  if (Math.sqrt(svv / n) < MIN_BOARD_SPREAD) return { ...base, valid: false, reason: 'board-flat' };
  const r = suv / Math.sqrt(suu * svv);
  const b = suv / svv;

  let agree = 0;
  let disagree = 0;
  const conflicts = [];
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const du = u[i] - u[j];
      const dv = v[i] - v[j];
      if (Math.abs(du) < TIE_EPS || dv === 0) continue;
      if (Math.sign(du) === Math.sign(dv)) agree++;
      else {
        disagree++;
        const [hi, lo] = du > 0 ? [i, j] : [j, i];
        conflicts.push({ youHigher: ids[hi], boardHigher: ids[lo], yourGap: Math.abs(du), boardGap: Math.abs(dv) });
      }
    }
  }
  conflicts.sort((x, y) => y.yourGap * y.boardGap - x.yourGap * x.boardGap);
  const sb = Math.sqrt(suu / svv);
  return {
    ...base, valid: true, ranked: n >= MIN_SHARED, r, score: r * confidence(n),
    a: mu - b * mv, b, sa: mu - sb * mv, sb, agree, disagree, conflicts, ids,
  };
}

// Every board, most similar first: ranked boards, then boards sharing too few models (reference
// only), then boards that can't be compared.
export function rankBoards(placements, boards) {
  return boards
    .map((b) => compareBoard(placements, b))
    .sort((x, y) => (y.valid - x.valid) || (!!y.ranked - !!x.ranked) || ((y.score ?? 0) - (x.score ?? 0)) || (y.n - x.n));
}

// Your predicted placements: every agreeing board maps its scores onto your scale, keeping its own
// spread (sa + sb × value; the least-squares map shrinks every board by r and squeezed the predicted
// tier list into B/C), then the boards are averaged with weight r² × confidence(n), split across a
// board family (Arena Text has 29 sub-boards; together they count about as much as one).
// Boards that disagree with you get 0. Unlike the ranking, predictions also use boards sharing only
// 4-5 of your models (at their lower weight): averaging cancels their chance matches, and keeping them
// predicted slightly better than dropping them (scripts/validate-scoring.mjs).
export function predictPlacements(results, boards, {
  minBoards = PREDICT_MIN_BOARDS, familyWeight = true, map = 'sd', minShared = MIN_COVERED,
} = {}) {
  const byId = new Map(boards.map((b) => [b.id, b]));
  const family = (b) => b.parent ?? b.id;
  const familySize = new Map();
  for (const b of boards) familySize.set(family(b), (familySize.get(family(b)) ?? 0) + 1);
  const acc = new Map();
  for (const res of results) {
    if (!res.valid || res.r <= 0 || res.n < minShared) continue;
    const board = byId.get(res.boardId);
    if (!board) continue; // not in the boards to predict from
    const w = (res.r ** 2 * confidence(res.n)) / (familyWeight ? familySize.get(family(board)) : 1);
    if (w <= 0) continue;
    for (const [id, [, v]] of Object.entries(board.scores)) {
      const a = acc.get(id) ?? { sum: 0, w: 0, k: 0, top: [] };
      a.sum += w * clamp(map === 'sd' ? res.sa + res.sb * v : res.a + res.b * v);
      a.w += w;
      a.k += 1;
      a.top.push([w, res.boardId]);
      acc.set(id, a);
    }
  }
  const out = new Map();
  for (const [id, a] of acc) {
    if (a.k < minBoards) continue;
    a.top.sort((x, y) => y[0] - x[0]);
    out.set(id, { score: a.sum / a.w, boards: a.k, topBoards: a.top.slice(0, 3).map(([, b]) => b) });
  }
  return out;
}

// ---------- grouping: what kind of board you're like ----------
// Every board has a dim; capability boards also have an area (scripts/lib/catalog.mjs, classifyBoard).
export const DIMS = ['capability', 'speed', 'cost', 'behavior', 'reliability'];
export const AREAS = ['frontend', 'backend', 'writing', 'math', 'knowledge', 'other'];
export const USES = ['frontend', 'backend', 'writing', 'math', 'knowledge']; // what "main use" can be

// results: rankBoards output (best first). Returns
//   top     the best ranked board, and dim, its dimension: the headline
//   dims    each dimension's best ranked board
//   inUse   with a main use, the ranked capability boards in that area, best first
// The headline stops at the dimension on purpose. Speed and cost boards differ from capability boards
// enough to tell apart from a handful of models; capability areas (frontend vs backend vs writing)
// don't: in simulations the best-matching capability board was in the user's own area only 20-50% of
// the time when a board measuring exactly their taste existed, and 0-35% when only related boards did
// (scripts/validate-dimensions.mjs). So the area comes from what you say you use models for.
export function profile(results, boards, { use = null } = {}) {
  const byId = new Map(boards.map((b) => [b.id, b]));
  const ranked = results.filter((r) => r.ranked && byId.has(r.boardId));
  const top = ranked[0] ?? null;
  const dims = [];
  for (const dim of DIMS) {
    const list = ranked.filter((r) => byId.get(r.boardId).dim === dim);
    if (list.length) dims.push({ dim, best: list[0], count: list.length });
  }
  const inUse = use
    ? ranked.filter((r) => { const b = byId.get(r.boardId); return b.dim === 'capability' && b.area === use; })
    : [];
  return { top, dim: top ? byId.get(top.boardId).dim : null, dims, use, inUse };
}

// Which boards "your version" is predicted from: every quality board (capability, behavior), but
// speed, cost and reliability boards only when your headline is that dimension. For everyone else
// their orderings have little to do with taste and only added noise (scripts/validate-scoring.mjs).
export const PRACTICAL_DIMS = ['speed', 'cost', 'reliability'];
export function predictionBoards(boards, dim) {
  return boards.filter((b) => !PRACTICAL_DIMS.includes(b.dim) || b.dim === dim);
}

// Does a board belong to a filter group: 'all', a dimension, or a capability area?
export function inGroup(board, group) {
  return group === 'all' || board.dim === group || (board.dim === 'capability' && board.area === group);
}

// Compact share format: "modelId~score~x,..." (score and x rounded).
export function encodePlacements(placed) {
  return Object.entries(placed).map(([id, p]) => `${encodeURIComponent(id)}~${Math.round(p.score * 10) / 10}~${Math.round(p.x * 1000) / 1000}`).join(',');
}

export function decodePlacements(str) {
  const out = {};
  for (const part of (str || '').split(',')) {
    const [id, s, x] = part.split('~');
    const score = Number(s);
    const xf = Number(x);
    if (!id || !Number.isFinite(score)) continue;
    out[decodeURIComponent(id)] = { score: clamp(score), x: Number.isFinite(xf) ? Math.max(0, Math.min(1, xf)) : 0.5 };
  }
  return out;
}
