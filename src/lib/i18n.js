// Lightweight zh / en internationalization.
import { tierLabel } from './scoring.js';

export const TIER_NAMES = {
  zh: { S: '夯爆了', A: '顶级', B: '人上人', C: 'NPC', D: '拉完了' },
  en: { S: 'S', A: 'A', B: 'B', C: 'C', D: 'D' },
};

export const CATEGORY_LABELS = {
  zh: {
    coding: '编程', agentic: 'Agent', professional: '职场', science: '科学', knowledge: '知识', reasoning: '推理',
    math: '数学', creative: '写作', preference: '人类偏好', vision: '视觉', games: '游戏', behavior: '风格',
    safety: '安全', composite: '综合', 'long-context': '长上下文', multilingual: '多语言', reliability: '稳定性', other: '其他',
  },
  en: {
    coding: 'Coding', agentic: 'Agentic', professional: 'Professional', science: 'Science', knowledge: 'Knowledge', reasoning: 'Reasoning',
    math: 'Math', creative: 'Writing', preference: 'Human Pref', vision: 'Vision', games: 'Games', behavior: 'Style',
    safety: 'Safety', composite: 'Overall', 'long-context': 'Long Context', multilingual: 'Multilingual', reliability: 'Reliability', other: 'Other',
  },
};

export const DIM_LABELS = {
  zh: { capability: '能力', speed: '速度', cost: '成本', behavior: '行为', reliability: '可靠性' },
  en: { capability: 'Capability', speed: 'Speed', cost: 'Cost', behavior: 'Behavior', reliability: 'Reliability' },
};

export const AREA_LABELS = {
  zh: { frontend: '前端·设计', backend: '后端·Agent 编程', writing: '写作', math: '数学', knowledge: '知识', other: '其他' },
  en: { frontend: 'Frontend & Design', backend: 'Backend & Agents', writing: 'Writing', math: 'Math', knowledge: 'Knowledge', other: 'Other' },
};

export const NORM_NOTES = {
  zh: {
    percent: '本身就是百分比',
    scale: '按榜单公布的分数区间线性换算',
    elo: 'Elo 换算成对中位模型的胜率',
    range: '按当前模型的最低到最高分线性换算',
    'log-range': '分布太偏，取对数后按最低到最高分换算',
  },
  en: {
    percent: 'native percentage',
    scale: 'scaled by published score range',
    elo: 'Elo converted to win-rate vs. median model',
    range: 'min-max scaled across current models',
    'log-range': 'log-scaled min-max (skewed distribution)',
  },
};

export const DIM_NOTES = {
  zh: {
    speed: '你觉得好用的模型，多半也跑得快。',
    cost: '你觉得好用的模型，多半也便宜。',
    behavior: '你在意的更像模型的脾气：指令遵循、情商、肯不肯回答。',
    reliability: '你在意的更像稳不稳：可用率、出错率。',
  },
  en: {
    speed: 'The models you prefer tend to be faster.',
    cost: 'The models you prefer tend to be cheaper.',
    behavior: 'Your taste tracks personality: instruction following, tone, willingness to answer.',
    reliability: 'Your taste tracks dependability: uptime and low error rates.',
  },
};

export const NEG_NOTES = {
  zh: { cost: '你喜欢的普遍更贵', speed: '你喜欢的普遍更慢' },
  en: { cost: 'you prefer pricier models', speed: 'you prefer slower models' },
};

export const T = {
  zh: {
    title: 'rank-your-benchmark',
    tagline: '按体感排模型，看哪个榜和你最像',
    placedCount: (n) => `已放 ${n}`,
    pendingPrompt: (name) => `点 tier 表放下 ${name}`,
    escCancel: '（Esc 取消）',
    copyLink: '复制链接',
    copyShareLink: '复制分享链接',
    saveImage: '保存图片',
    clear: '清空',
    clearConfirm: '清空 tier 表？',
    howItWorks: '怎么算的？',
    linkCopied: '链接已复制',
    copyFallback: '复制这个链接：',
    exportFailed: '图片生成失败',
    // Pool
    poolAria: '模型池',
    featured: '热门新模型',
    allModels: '全部',
    searchPlaceholder: '搜索模型或厂商',
    allLabs: '全部厂商',
    noMatch: '没有匹配的模型',
    poolDone: '这一组都放完了',
    openWeights: '开放权重',
    released: (d) => `${d} 发布`,
    boardsCount: (n) => `${n} 个榜单有成绩`,
    // Board
    boardAria: 'tier 表',
    removeModel: (name) => `移除 ${name}`,
    centerSnap: (tier) => `${tier} 正中`,
    onLine: (label, score) => `${label} 压线 · ${score}`,
    dragOffRemove: '松手移除',
    dragIntoBoard: '拖进 tier 表',
    // Results tabs & empty
    resultsAria: '比对结果',
    tabOverview: '概览',
    tabBoards: '榜单',
    tabYours: '你的版本',
    emptyKicker: '你的体感像哪个榜？',
    emptyLead: (min) => `从左侧挑至少 ${min} 个你用过的模型排进 tier 表。`,
    emptyProgress: (n, min) => `已放 ${n} / ${min} 个`,
    emptyPoolMeta: (boards, models) => `比对池：${boards} 个在更榜单 · ${models} 个模型`,
    // Overview
    flatKicker: '先拉开点差距',
    flatLead: '模型几乎在同一高度，把更好的往上挪、差的往下挪。',
    noTopKicker: '共同模型太少',
    noTopLead: (min) => `还没有榜单和你重合至少 ${min} 个模型，多放几个常见模型试试。`,
    yourDimKicker: '你的体感主要对应',
    topMatchPct: '最高一致度',
    capabilityHint: '选个主要用途，看看对应方向里谁最像你。',
    mainUse: '主要用途',
    anyUse: '不限',
    bestInUse: '这个方向最像你',
    allAntiInUse: '这个方向的榜都和你反着来。',
    tooFewInUse: (min) => `重合模型都不到 ${min} 个。`,
    bestBoardLabel: '最像你的榜',
    sharedModels: (n) => `${n} 个共同模型`,
    tagCommunity: '社区体感',
    tagSub: '子榜',
    whyAllAgree: (n, pairs, close) => `覆盖 ${n} 个模型，${pairs} 对排序全一致${close ? '，分差也很贴近。' : '。'}`,
    whyConflict: (pairs, agree, hi, lo) => `${pairs} 对里 ${agree} 对一致。最大分歧：你把 ${hi} 放得比 ${lo} 高，它相反。`,
    nextBest: '其次',
    mostOpposite: '最反着来',
    leastSimilar: '最不像',
    dimsTitle: '各维度最像你的榜',
    allAntiDim: '整类都和你反着来',
    // Boards tab
    allGroup: '全部',
    dimGroupAria: '按维度看',
    areaGroupAria: '能力细分',
    areaLabel: '细分',
    mainOnly: '只看主榜（隐藏子榜）',
    noBoardsInGroup: (min) => `这一组里没有和你重合至少 ${min} 个模型的榜。`,
    collapse: '收起',
    showAll: (n) => `显示全部 ${n} 个`,
    lowSummary: (n, minC, minS) => `仅供参考：${n} 个榜只重合 ${minC}–${minS} 个模型`,
    statsLine: (r, n, total, pairs, agree) => `r = ${r} · 覆盖 ${n}/${total} · ${pairs} 对里 ${agree} 对一致`,
    legendYou: '你摆的位置',
    legendThem: (name) => `${name}（换算到你的尺度）`,
    conflictItem: (hi, lo, loRaw, hiRaw) => `你：${hi} > ${lo}　它：${lo} ${loRaw} > ${hi} ${hiRaw}`,
    agreeAll: '排序和你完全一致。',
    dataTable: '数据表',
    colModel: '模型',
    colYou: '你',
    colRaw: '原始分',
    colNorm: '0–100',
    colMapped: '换算后',
    sourceLink: '原始榜单 ↗',
    updatedAt: (d) => `更新于 ${d}`,
    normPrefix: '换算：',
    flipped: '（越低越好，已翻转）',
    tipYou: (lbl, score) => `你：${lbl} · ${score}`,
    tipThem: (name, raw, mapped) => `${name}：${raw}（换算 ${mapped}）`,
    // Yours tab
    yoursSubtitle: '按最像你的榜单推算其余模型位置',
    yoursFeatured: '热门',
    yoursAll: (n) => `全部 ${n}`,
    yoursMissing: (n) => `蓝点为自排 · 另有 ${n} 个模型数据不足`,
    yoursLegend: '蓝点为自排',
    miniMine: (lbl, score) => `自排 ${lbl} · ${score}`,
    miniPredSub: (lbl, score) => `榜单推算：${lbl} · ${score}`,
    miniPred: (lbl, score) => `推算 ${lbl} · ${score}`,
    miniPredMeta: (n, boards) => `${n} 个榜推算，主要参考 ${boards}`,
    // Share card
    shareTitle: '我的模型体感 tier 榜',
    shareHeadDim: (dim, area) => `我的体感主要对应「${dim}」${area ? ` · 主要做${area}` : ''}　最像的榜：`,
    shareHeadDefault: '我的体感最像',
    shareNote: (models, boards) => `${models} 个模型 · 对比 ${boards} 个榜单 · 数据：Priors 开放数据`,
    // Method modal
    modalTitle: '怎么算的 & 数据说明',
    modalClose: '关闭',
    modalAlgoTitle: '一致度算法',
    modalAlgoBody: (min) => `每个榜的分数先统一换算到 0–100：百分比直接用；Elo 换算成对中位模型的胜率；其余按榜单公布的分数区间或当前最低到最高分换算。一致度 = 你摆的位置与榜单分数的相关系数，排序和分差都算进去，共同模型少的会打折；重合不到 ${min} 个模型的榜不参与排名。`,
    modalDimTitle: '维度与方向',
    modalDimBody: '榜单分为能力、速度、成本、行为、可靠性五个维度，标题取最像你的榜单所属维度。能力榜细分为前端·设计、后端·Agent 编程、写作、数学、知识，可按主要用途筛选推荐。“你的版本”按同向榜单加权推算未放置模型。',
    modalDataTitle: '数据来源',
    modalDataBody: (date, sources, boards, models, stale, dup, thin) => `快照 ${date}，汇总自 ${sources} 个来源，收录 ${boards} 个榜单、${models} 个模型（排除了 ${stale} 个久未更新、${dup} 个重复转载、${thin} 个区分度不足的榜）。同一模型多档位取最佳成绩。`,
    modalCredits: 'Logo 来自 LobeHub Icons（MIT），商标归各公司所有。',
    loadError: (msg) => `数据加载失败：${msg}`,
  },
  en: {
    title: 'vibe rank your benchmark',
    tagline: 'Tier-list models by vibe, see which benchmarks agree',
    placedCount: (n) => `${n} placed`,
    pendingPrompt: (name) => `Click the board to drop ${name}`,
    escCancel: ' (Esc)',
    copyLink: 'Copy link',
    copyShareLink: 'Copy share link',
    saveImage: 'Save PNG',
    clear: 'Reset',
    clearConfirm: 'Clear the tier board?',
    howItWorks: 'Method',
    linkCopied: 'Link copied',
    copyFallback: 'Copy this link:',
    exportFailed: 'Failed to export image',
    // Pool
    poolAria: 'Model pool',
    featured: 'Featured',
    allModels: 'All',
    searchPlaceholder: 'Search models or labs',
    allLabs: 'All labs',
    noMatch: 'No matching models',
    poolDone: 'All models in this group placed',
    openWeights: 'Open weights',
    released: (d) => `Released ${d}`,
    boardsCount: (n) => `In ${n} benchmarks`,
    // Board
    boardAria: 'Tier board',
    removeModel: (name) => `Remove ${name}`,
    centerSnap: (tier) => `${tier} center`,
    onLine: (label, score) => `${label} line · ${score}`,
    dragOffRemove: 'Drop to remove',
    dragIntoBoard: 'Drag onto board',
    // Results tabs & empty
    resultsAria: 'Match results',
    tabOverview: 'Overview',
    tabBoards: 'Boards',
    tabYours: 'Predicted',
    emptyKicker: 'Which benchmark matches your vibe?',
    emptyLead: (min) => `Drag at least ${min} models you use from the left onto the tier board.`,
    emptyProgress: (n, min) => `${n} / ${min} placed`,
    emptyPoolMeta: (boards, models) => `Pool: ${boards} live benchmarks · ${models} models`,
    // Overview
    flatKicker: 'Spread them out a bit',
    flatLead: 'Your models sit at almost the same height. Move favorites higher and weaker ones lower.',
    noTopKicker: 'Not enough overlap yet',
    noTopLead: (min) => `No benchmark shares at least ${min} of your placed models. Add a few more common ones.`,
    yourDimKicker: 'Your vibe mainly tracks',
    topMatchPct: 'Top match',
    capabilityHint: 'Pick a main use to see which benchmarks fit that area best.',
    mainUse: 'Main use',
    anyUse: 'Any',
    bestInUse: 'Closest in this area',
    allAntiInUse: 'Every board in this area runs opposite to you.',
    tooFewInUse: (min) => `Fewer than ${min} shared models in this area.`,
    bestBoardLabel: 'Closest benchmark',
    sharedModels: (n) => `${n} shared`,
    tagCommunity: 'Community',
    tagSub: 'Sub-board',
    whyAllAgree: (n, pairs, close) => `Covers ${n} models; all ${pairs} pairs agree${close ? ' with closely matching gaps.' : '.'}`,
    whyConflict: (pairs, agree, hi, lo) => `${agree}/${pairs} pairs agree. Biggest split: you rank ${hi} above ${lo}; it flips them.`,
    nextBest: 'Next',
    mostOpposite: 'Most opposite',
    leastSimilar: 'Least similar',
    dimsTitle: 'Best match per dimension',
    allAntiDim: 'runs opposite to you',
    // Boards tab
    allGroup: 'All',
    dimGroupAria: 'Filter by dimension',
    areaGroupAria: 'Capability area',
    areaLabel: 'Area',
    mainOnly: 'Main boards only (hide sub-boards)',
    noBoardsInGroup: (min) => `No boards in this group share at least ${min} models with you.`,
    collapse: 'Show less',
    showAll: (n) => `Show all ${n}`,
    lowSummary: (n, minC, minS) => `Reference only: ${n} boards sharing ${minC}–${minS} models`,
    statsLine: (r, n, total, pairs, agree) => `r = ${r} · ${n}/${total} models · ${agree}/${pairs} pairs agree`,
    legendYou: 'Your placement',
    legendThem: (name) => `${name} (mapped to your scale)`,
    conflictItem: (hi, lo, loRaw, hiRaw) => `You: ${hi} > ${lo} · Board: ${lo} ${loRaw} > ${hi} ${hiRaw}`,
    agreeAll: 'Exact pairwise order match.',
    dataTable: 'Data table',
    colModel: 'Model',
    colYou: 'You',
    colRaw: 'Raw',
    colNorm: '0–100',
    colMapped: 'Mapped',
    sourceLink: 'Original board ↗',
    updatedAt: (d) => `Updated ${d}`,
    normPrefix: 'Scale: ',
    flipped: ' (lower is better, flipped)',
    tipYou: (lbl, score) => `You: ${lbl} · ${score}`,
    tipThem: (name, raw, mapped) => `${name}: ${raw} (mapped ${mapped})`,
    // Yours tab
    yoursSubtitle: 'Unplaced models predicted from your closest boards',
    yoursFeatured: 'Featured',
    yoursAll: (n) => `All ${n}`,
    yoursMissing: (n) => `Blue dot = your placement · ${n} models lack enough data`,
    yoursLegend: 'Blue dot = your placement',
    miniMine: (lbl, score) => `Placed ${lbl} · ${score}`,
    miniPredSub: (lbl, score) => `Predicted: ${lbl} · ${score}`,
    miniPred: (lbl, score) => `Predicted ${lbl} · ${score}`,
    miniPredMeta: (n, boards) => `${n} boards, led by ${boards}`,
    // Share card
    shareTitle: 'My vibe tier list',
    shareHeadDim: (dim, area) => `My vibe tracks ${dim}${area ? ` · ${area}` : ''} — closest boards:`,
    shareHeadDefault: 'Closest benchmarks:',
    shareNote: (models, boards) => `${models} models · ${boards} benchmarks · Data: Priors Open Data`,
    // Method modal
    modalTitle: 'Method & Data',
    modalClose: 'Close',
    modalAlgoTitle: 'Scoring',
    modalAlgoBody: (min) => `Each benchmark is normalized to 0–100 (native percentages directly, Elo as win-rate vs. the median model, others scaled to published or min-max range). Match score is Pearson correlation weighted by shared-model confidence; boards sharing fewer than ${min} models are unranked.`,
    modalDimTitle: 'Dimensions & Areas',
    modalDimBody: 'Boards are grouped into Capability, Speed, Cost, Behavior, and Reliability. Capability boards split further into Frontend & Design, Backend & Agents, Writing, Math, and Knowledge. "Predicted" averages agreeing boards onto your tier scale.',
    modalDataTitle: 'Data',
    modalDataBody: (date, sources, boards, models, stale, dup, thin) => `Snapshot ${date} across ${sources} sources: ${boards} benchmarks, ${models} models (excluding ${stale} stale, ${dup} duplicate, and ${thin} low-signal boards). Best reasoning tier per model is used.`,
    modalCredits: 'Logos from LobeHub Icons (MIT). Trademarks belong to their owners.',
    loadError: (msg) => `Failed to load data: ${msg}`,
  },
};

export function detectLang() {
  try {
    const saved = localStorage.getItem('ryb.lang.v1');
    if (saved === 'zh' || saved === 'en') return saved;
  } catch { /* private mode */ }
  if (typeof navigator !== 'undefined' && /^en\b/i.test(navigator.language || '')) return 'en';
  return 'zh';
}

export const tierName = (t, lang = 'zh') => TIER_NAMES[lang]?.[t] ?? t;

export function fmtTierLabel(score, lang = 'zh') {
  const raw = tierLabel(score);
  return raw.split('/').map((t) => tierName(t, lang)).join(lang === 'zh' ? '/' : '/');
}

export const categoryLabel = (c, lang = 'zh') => CATEGORY_LABELS[lang]?.[c] ?? c;
export const dimLabel = (d, lang = 'zh') => DIM_LABELS[lang]?.[d] ?? d;
export const areaLabel = (a, lang = 'zh') => AREA_LABELS[lang]?.[a] ?? a;
export const groupLabel = (g, lang = 'zh') => (g === 'all' ? T[lang].allGroup : DIM_LABELS[lang]?.[g] ?? AREA_LABELS[lang]?.[g] ?? g);
export const boardKind = (b, lang = 'zh') => (b.dim && b.dim !== 'capability'
  ? dimLabel(b.dim, lang)
  : b.area && b.area !== 'other' ? areaLabel(b.area, lang) : categoryLabel(b.category, lang));
