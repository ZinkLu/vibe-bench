// Labels and small formatting helpers shared by the components.

export const TIER_COLORS = { S: '#ff7f7f', A: '#ffbf7f', B: '#ffdf7f', C: '#ffff7f', D: '#bfff7f' };

export const CATEGORY_LABELS = {
  coding: '编程', agentic: 'Agent', professional: '职场', science: '科学', knowledge: '知识', reasoning: '推理',
  math: '数学', creative: '写作', preference: '人类偏好', vision: '视觉', games: '游戏', behavior: '风格',
  safety: '安全', composite: '综合', 'long-context': '长上下文', multilingual: '多语言', reliability: '稳定性', other: '其他',
};
export const categoryLabel = (c) => CATEGORY_LABELS[c] ?? c;

// Result groups (see classifyBoard in scripts/lib/catalog.mjs).
export const DIM_LABELS = { capability: '能力', speed: '速度', cost: '成本', behavior: '行为', reliability: '可靠性' };
export const AREA_LABELS = { frontend: '前端·设计', backend: '后端·Agent 编程', writing: '写作', math: '数学', knowledge: '知识', other: '其他' };
export const groupLabel = (g) => (g === 'all' ? '全部' : DIM_LABELS[g] ?? AREA_LABELS[g] ?? g);
// What a board is about, for its meta line: its dimension, its capability area, or (for capability
// boards in no named area) the board's own category.
export const boardKind = (b) => (b.dim && b.dim !== 'capability' ? DIM_LABELS[b.dim]
  : b.area && b.area !== 'other' ? AREA_LABELS[b.area] : categoryLabel(b.category));

export const safeColor = (c) => (/^#[0-9a-f]{3,8}$/i.test(c ?? '') ? c : '#777777');
export const safeUrl = (u) => (/^https?:\/\//i.test(u ?? '') ? u : undefined);
export const pctText = (x) => `${Math.round(x * 100)}%`;
export const short = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
export const initials = (s) => String(s).split(/[\s\-_.]+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');

export function fmtRaw(v, unit) {
  const a = Math.abs(v);
  const num = a >= 1000 ? Math.round(v).toLocaleString('en-US') : a >= 100 ? v.toFixed(0) : a >= 10 ? v.toFixed(1) : v.toFixed(2);
  if (unit === 'percent') return `${num}%`;
  if (unit === 'usd') return `$${num}`;
  if (unit === 'elo') return `${Math.round(v)} Elo`;
  return num;
}
