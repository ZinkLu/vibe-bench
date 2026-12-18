// App state: the catalog, your placements and main use (saved to localStorage and the share link),
// and view settings.
import { create } from 'zustand';
import { encodePlacements, decodePlacements, USES } from './lib/scoring.js';
import { detectLang, T } from './lib/i18n.js';

export const SCORE_MIN = 7; // keeps a whole card inside the board
export const SCORE_MAX = 93;
export const clampScore = (s) => Math.min(SCORE_MAX, Math.max(SCORE_MIN, s));
export const clamp01 = (x) => Math.min(1, Math.max(0, x));

const STORE_KEY = 'ryb.placements.v1';
const USE_KEY = 'ryb.use.v1';
const LANG_KEY = 'ryb.lang.v1';
let toastTimer = null;

function applyLangMeta(lang) {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
  document.title = T[lang].title;
}

// Share links: #p=<placements>[&u=<main use>]. Placement ids are URI-encoded, so they never hold "&".
function readHash() {
  const out = {};
  for (const part of location.hash.replace(/^#/, '').split('&')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i)] = part.slice(i + 1);
  }
  return out;
}

function loadSaved(modelById) {
  const hash = readHash();
  const fromHash = 'p' in hash ? hash.p : null;
  let placed = {};
  let use = null;
  try {
    placed = decodePlacements(fromHash ?? localStorage.getItem(STORE_KEY) ?? '');
    use = fromHash !== null ? hash.u ?? null : localStorage.getItem(USE_KEY);
  } catch { placed = {}; }
  for (const id of Object.keys(placed)) {
    if (!modelById.has(id)) delete placed[id];
    else placed[id].score = clampScore(placed[id].score);
  }
  return { placed, use: USES.includes(use) ? use : null };
}

export function saveState({ placed, use }) {
  const enc = encodePlacements(placed);
  try {
    localStorage.setItem(STORE_KEY, enc);
    if (use) localStorage.setItem(USE_KEY, use); else localStorage.removeItem(USE_KEY);
  } catch { /* private mode */ }
  history.replaceState(null, '', enc ? `#p=${enc}${use ? `&u=${use}` : ''}` : location.pathname + location.search);
}

export const useStore = create((set) => ({
  catalog: null,
  modelById: new Map(),
  boardById: new Map(),
  placed: {}, // modelId -> { score: 0..100 (top = 100), x: 0..1 }
  use: null, // main use: a capability area, or null
  lang: detectLang(),
  toast: null,
  selected: null, // a placed model, for keyboard nudging
  pending: null, // a pool model picked up by a click, waiting for a click on the board
  focusId: null, // a placed model to focus after the next render
  view: { pool: 'featured', lab: null, query: '', group: 'all', mainOnly: true, showAll: false, lowOpen: false, open: [], yoursAll: false, resTab: 'overview' },

  init(catalog) {
    const modelById = new Map(catalog.models.map((m) => [m.id, m]));
    const boardById = new Map(catalog.boards.map((b) => [b.id, b]));
    const saved = loadSaved(modelById);
    const hash = readHash();
    const lang = (hash.lang === 'en' || hash.lang === 'zh') ? hash.lang : detectLang();
    applyLangMeta(lang);
    set({ catalog, modelById, boardById, lang, ...saved });
  },
  toggleLang() {
    set((s) => {
      const lang = s.lang === 'zh' ? 'en' : 'zh';
      try { localStorage.setItem(LANG_KEY, lang); } catch { /* private mode */ }
      applyLangMeta(lang);
      return { lang };
    });
  },
  flash(msg) {
    clearTimeout(toastTimer);
    set({ toast: msg });
    toastTimer = setTimeout(() => set({ toast: null }), 1800);
  },
  place: (id, score, x, focus = false) => set((s) => ({
    placed: { ...s.placed, [id]: { score: clampScore(score), x: clamp01(x) } }, pending: null, focusId: focus ? id : null,
  })),
  nudge: (id, dScore, dx) => set((s) => {
    const p = s.placed[id];
    return p ? { placed: { ...s.placed, [id]: { score: clampScore(p.score + dScore), x: clamp01(p.x + dx) } }, selected: id, focusId: id } : {};
  }),
  remove: (id) => set((s) => {
    const placed = { ...s.placed };
    delete placed[id];
    return { placed, selected: s.selected === id ? null : s.selected };
  }),
  reset: () => set({ placed: {}, selected: null, pending: null }),
  select: (id) => set((s) => ({ selected: s.selected === id ? null : id, pending: null, focusId: id })),
  pick: (id) => set((s) => ({ pending: s.pending === id ? null : id, selected: null })),
  cancel: () => set({ pending: null, selected: null }),
  // Picking a main use also shows that area's boards in the list.
  setUse: (use) => set((s) => ({ use, view: { ...s.view, group: use ?? 'all', showAll: false } })),
  setView: (patch) => set((s) => ({ view: { ...s.view, ...patch } })),
  toggleOpen: (id) => set((s) => {
    const open = s.view.open.includes(id) ? s.view.open.filter((x) => x !== id) : [...s.view.open, id];
    return { view: { ...s.view, open } };
  }),
}));

// Keep localStorage and the share link in step with your placements and main use (not on first load,
// so opening someone's link doesn't overwrite your own saved board until you change something).
useStore.subscribe((s, prev) => {
  if (prev.catalog && (s.placed !== prev.placed || s.use !== prev.use)) saveState(s);
});
