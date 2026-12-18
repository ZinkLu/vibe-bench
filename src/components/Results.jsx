// Results panel: Overview, Boards list, and Predicted tier list.
import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../store.js';
import { tierOf, inGroup, TIERS, DIMS, AREAS, USES, MIN_COVERED, MIN_SHARED } from '../lib/scoring.js';
import { TIER_COLORS, fmtRaw, pctText, safeUrl, short } from '../lib/format.js';
import {
  T, NORM_NOTES, DIM_NOTES, NEG_NOTES, tierName, fmtTierLabel,
  dimLabel, areaLabel, groupLabel, boardKind,
} from '../lib/i18n.js';
import { Tile, Tip } from './Tile.jsx';

const TOP_ROWS = 20;
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const clamp = (x) => Math.max(0, Math.min(100, x));

const useBoards = () => useStore((s) => s.boardById);
const useLang = () => useStore((s) => s.lang);

function useOpenBoard() {
  const { boardById, view, setView } = useStore(useShallow((s) => ({ boardById: s.boardById, view: s.view, setView: s.setView })));
  return (id) => {
    setView({
      resTab: 'boards',
      open: view.open.includes(id) ? view.open : [...view.open, id],
      showAll: true,
      group: inGroup(boardById.get(id), view.group) ? view.group : 'all',
    });
    requestAnimationFrame(() => {
      const row = document.querySelector(`[data-action="toggle-board"][data-board="${CSS.escape(id)}"]`);
      row?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      row?.focus({ preventScroll: true });
    });
  };
}

function Meter({ v }) {
  const zero = 25;
  const w = Math.min(1, Math.abs(v)) * (v >= 0 ? 100 - zero : zero);
  return (
    <span className="meter" aria-hidden="true">
      <i className={v >= 0 ? 'pos' : 'neg'} style={{ left: `${v >= 0 ? zero : zero - w}%`, width: `${w}%` }} />
      <b style={{ left: `${zero}%` }} />
    </span>
  );
}

function MetaBits({ b, r }) {
  const lang = useLang();
  const t = T[lang];
  return (
    <>
      <span>{b.host || b.source}</span>
      <span>{boardKind(b, lang)}</span>
      {r && <span>{t.sharedModels(r.n)}</span>}
      {b.community && <span className="tag">{t.tagCommunity}</span>}
      {b.parent && <span className="tag dim">{t.tagSub}</span>}
    </>
  );
}

function BoardChip({ r }) {
  const b = useBoards().get(r.boardId);
  const openBoard = useOpenBoard();
  return (
    <button type="button" className="chip" onClick={() => openBoard(b.id)}>
      <span>{b.shortName}</span><b className={r.display < 0 ? 'neg' : ''}>{pctText(r.display)}</b>
    </button>
  );
}

// ---------- empty state ----------
function EmptyCard({ n, minModels }) {
  const { catalog, lang } = useStore(useShallow((s) => ({ catalog: s.catalog, lang: s.lang })));
  const t = T[lang];
  return (
    <div className="res-body">
      <div className="empty-state">
        <div className="kicker">{t.emptyKicker}</div>
        <p className="lead">{t.emptyLead(minModels)}</p>
        <div className="progress" aria-label={t.emptyProgress(n, minModels)}>
          {Array.from({ length: minModels }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}
        </div>
        <p className="progress-note">{t.emptyProgress(n, minModels)}</p>
        <p className="muted small">{t.emptyPoolMeta(catalog.boards.length, catalog.models.length)}</p>
      </div>
    </div>
  );
}

// ---------- overview ----------
function whyLine(modelById, r, lang) {
  const t = T[lang];
  const name = (id) => modelById.get(id)?.name ?? id;
  const pairs = r.agree + r.disagree;
  if (!r.disagree) return t.whyAllAgree(r.n, pairs, r.r >= 0.9);
  const c = r.conflicts[0];
  return t.whyConflict(pairs, r.agree, name(c.youHigher), name(c.boardHigher));
}

function UseLine({ p }) {
  const { use, setUse, lang } = useStore(useShallow((s) => ({ use: s.use, setUse: s.setUse, lang: s.lang })));
  const t = T[lang];
  const good = p ? p.inUse.filter((r) => r.display > 0).slice(0, 3) : [];
  return (
    <div className="use-line">
      <label>
        {t.mainUse}
        <select data-action="use" aria-label={t.mainUse} value={use ?? ''} onChange={(e) => setUse(USES.includes(e.target.value) ? e.target.value : null)}>
          <option value="">{t.anyUse}</option>
          {USES.map((u) => <option key={u} value={u}>{areaLabel(u, lang)}</option>)}
        </select>
      </label>
      {use && p && (good.length
        ? <span className="use-top"><span className="muted">{t.bestInUse}</span>{good.map((r) => <BoardChip key={r.boardId} r={r} />)}</span>
        : <span className="muted">{p.inUse.length ? t.allAntiInUse : t.tooFewInUse(MIN_SHARED)}</span>)}
    </div>
  );
}

function DimsBlock({ p }) {
  const { boardById, setView, lang } = useStore(useShallow((s) => ({ boardById: s.boardById, setView: s.setView, lang: s.lang })));
  const t = T[lang];
  if (p.dims.length < 2) return null;
  const show = (dim) => {
    setView({ resTab: 'boards', group: dim, showAll: false });
    requestAnimationFrame(() => {
      document.querySelector(`[data-action="cat"][data-cat="${dim}"]`)?.focus({ preventScroll: true });
    });
  };
  return (
    <div className="dims">
      <div className="hero-label">{t.dimsTitle}</div>
      {p.dims.map(({ dim, best }) => {
        const b = boardById.get(best.boardId);
        const neg = best.display < 0;
        const name = neg ? `${b.shortName} · ${NEG_NOTES[lang][dim] ?? t.allAntiDim}` : b.shortName;
        return (
          <button key={dim} type="button" className={`dim-row${dim === p.dim ? ' on' : ''}`} data-group={dim} onClick={() => show(dim)}>
            <span className="dim-name">{dimLabel(dim, lang)}</span>
            <Meter v={best.display} />
            <span className={`dim-pct${neg ? ' neg' : ''}`}>{pctText(best.display)}</span>
            <span className="dim-board">{name}</span>
          </button>
        );
      })}
    </div>
  );
}

function HeroCard({ res, onCopy, onSave }) {
  const { boardById, modelById, lang } = useStore(useShallow((s) => ({ boardById: s.boardById, modelById: s.modelById, lang: s.lang })));
  const t = T[lang];
  const openBoard = useOpenBoard();
  if (res.flat) {
    return (
      <div className="hero-pane">
        <div className="kicker">{t.flatKicker}</div>
        <p className="lead">{t.flatLead}</p>
      </div>
    );
  }
  const p = res.profile;
  if (!p.top) {
    return (
      <div className="hero-pane">
        <div className="kicker">{t.noTopKicker}</div>
        <p className="lead">{t.noTopLead(MIN_SHARED)}</p>
        <UseLine p={null} />
      </div>
    );
  }
  const top = p.top;
  const b = boardById.get(top.boardId);
  const { ranked } = res;
  const tail = ranked[ranked.length - 1];
  const note = p.dim !== 'capability' ? DIM_NOTES[lang][p.dim] : (p.use ? null : t.capabilityHint);
  return (
    <div className="hero-pane">
      <div className="hero-top-row">
        <div>
          <div className="kicker">{t.yourDimKicker}</div>
          <div className="hero-dim">{dimLabel(p.dim, lang)}</div>
        </div>
        <div className="hero-score"><b>{pctText(top.display)}</b><span>{t.topMatchPct}</span></div>
      </div>
      {note && <p className="dim-note">{note}</p>}
      <UseLine p={p} />
      <div className="hero-main">
        <div className="hero-name">
          <div className="hero-label">{t.bestBoardLabel}</div>
          <button type="button" className="hero-title" onClick={() => openBoard(b.id)}>{b.name}</button>
          <div className="meta"><MetaBits b={b} r={top} /></div>
        </div>
      </div>
      <p className="why">{whyLine(modelById, top, lang)}</p>
      {ranked.length > 1 && (
        <div className="chips-line"><span className="muted">{t.nextBest}</span>{ranked.slice(1, 4).map((r) => <BoardChip key={r.boardId} r={r} />)}</div>
      )}
      {ranked.length > 4 && (
        <div className="chips-line"><span className="muted">{tail.r < 0 ? t.mostOpposite : t.leastSimilar}</span><BoardChip r={tail} /></div>
      )}
      <DimsBlock p={p} />
      <div className="hero-actions">
        <button type="button" className="btn" onClick={onCopy}>{t.copyShareLink}</button>
        <button type="button" className="btn ghost" onClick={onSave}>{t.saveImage}</button>
      </div>
    </div>
  );
}

// ---------- every board ----------
function onYourScale(u, v) {
  const mu = mean(u);
  const mv = mean(v);
  const su = Math.sqrt(mean(u.map((x) => (x - mu) ** 2)));
  const sv = Math.sqrt(mean(v.map((x) => (x - mv) ** 2)));
  return v.map((x) => clamp(sv ? mu + ((x - mv) * su) / sv : mu));
}

function Dumbbell({ b, ids, u, mapped }) {
  const { modelById, lang } = useStore(useShallow((s) => ({ modelById: s.modelById, lang: s.lang })));
  const t = T[lang];
  const W = 520;
  const L = 132;
  const R = 16;
  const T0 = 26;
  const rowH = 28;
  const H = T0 + ids.length * rowH + 6;
  const x = (s) => L + (s / 100) * (W - L - R);
  return (
    <div className="dd-wrap">
      <svg viewBox={`0 0 ${W} ${H}`} className="dd" role="group" aria-label={b.name}>
        {[20, 40, 60, 80].map((line) => <line key={line} x1={x(line)} x2={x(line)} y1={T0 - 8} y2={H - 2} className="dd-grid" />)}
        {['D', 'C', 'B', 'A', 'S'].map((tier, i) => (
          <text key={tier} x={x(10 + 20 * i)} y={15} className="dd-tier" textAnchor="middle">{tierName(tier, lang)}</text>
        ))}
        {ids.map((id, i) => {
          const name = modelById.get(id)?.name ?? id;
          const y = T0 + i * rowH + rowH / 2;
          const uLbl = fmtTierLabel(u[i], lang);
          const mLbl = fmtTierLabel(mapped[i], lang);
          return (
            <Tip key={id} content={<>
              <b>{`${uLbl} · ${u[i].toFixed(0)}  →  ${mLbl} · ${mapped[i].toFixed(0)}`}</b>
              <div className="tip-sub">{name}</div>
              <div className="tip-row"><i className="key you" />{t.tipYou(uLbl, u[i].toFixed(0))}</div>
              <div className="tip-row"><i className="key them" />{t.tipThem(b.shortName, fmtRaw(b.scores[id][0], b.unit), mapped[i].toFixed(0))}</div>
            </>}>
              <g className="dd-row" tabIndex={0}>
                <rect x={0} y={y - rowH / 2} width={W} height={rowH} className="dd-hit" />
                <text x={L - 10} y={y + 4} textAnchor="end" className="dd-label">{short(name, 18)}</text>
                <line x1={x(u[i])} x2={x(mapped[i])} y1={y} y2={y} className="dd-link" />
                <circle cx={x(mapped[i])} cy={y} r={7} className="dd-them" />
                <circle cx={x(u[i])} cy={y} r={4.5} className="dd-you" />
              </g>
            </Tip>
          );
        })}
      </svg>
    </div>
  );
}

function BoardDetail({ res, r, b }) {
  const { modelById, lang } = useStore(useShallow((s) => ({ modelById: s.modelById, lang: s.lang })));
  const t = T[lang];
  const ids = [...r.ids].sort((x, y) => res.scores[y] - res.scores[x]);
  const u = ids.map((id) => res.scores[id]);
  const mapped = onYourScale(u, ids.map((id) => b.scores[id][1]));
  const name = (id) => modelById.get(id)?.name ?? id;
  const url = safeUrl(b.url);
  return (
    <div className="bdetail">
      {b.description && <p className="bdesc">{b.description}</p>}
      <p className="bstats">{t.statsLine(r.r.toFixed(2), r.n, res.nPlaced, r.agree + r.disagree, r.agree)}</p>
      <div className="legend">
        <span><i className="key you" />{t.legendYou}</span>
        <span><i className="key them" />{t.legendThem(b.shortName)}</span>
      </div>
      <Dumbbell b={b} ids={ids} u={u} mapped={mapped} />
      {r.conflicts.length ? (
        <ul className="conflicts">
          {r.conflicts.slice(0, 3).map((c) => (
            <li key={`${c.youHigher}>${c.boardHigher}`}>
              {t.conflictItem(
                name(c.youHigher),
                name(c.boardHigher),
                fmtRaw(b.scores[c.boardHigher][0], b.unit),
                fmtRaw(b.scores[c.youHigher][0], b.unit),
              )}
            </li>
          ))}
        </ul>
      ) : <p className="agree-all">{t.agreeAll}</p>}
      <details className="dtable">
        <summary>{t.dataTable}</summary>
        <table>
          <thead><tr><th>{t.colModel}</th><th>{t.colYou}</th><th>{t.colRaw}</th><th>{t.colNorm}</th><th>{t.colMapped}</th></tr></thead>
          <tbody>
            {ids.map((id, i) => (
              <tr key={id}>
                <td>{name(id)}</td>
                <td>{`${fmtTierLabel(u[i], lang)} · ${u[i].toFixed(0)}`}</td>
                <td>{fmtRaw(b.scores[id][0], b.unit)}</td>
                <td>{b.scores[id][1].toFixed(1)}</td>
                <td>{`${fmtTierLabel(mapped[i], lang)} · ${mapped[i].toFixed(0)}`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      <p className="bfoot">
        {url && <a href={url} target="_blank" rel="noopener noreferrer">{t.sourceLink}</a>}
        {b.lastUpdated ? ` · ${t.updatedAt(b.lastUpdated)}` : ''}
        {` · ${t.normPrefix}${NORM_NOTES[lang][b.norm] ?? b.norm}${b.higherIsBetter ? '' : t.flipped}`}
      </p>
    </div>
  );
}

function BoardRow({ res, r, label }) {
  const { boardById, open, toggleOpen } = useStore(useShallow((s) => ({ boardById: s.boardById, open: s.view.open, toggleOpen: s.toggleOpen })));
  const b = boardById.get(r.boardId);
  const isOpen = open.includes(b.id);
  return (
    <li className={`brow${isOpen ? ' open' : ''}`}>
      <button type="button" className="brow-main" data-action="toggle-board" data-board={b.id} aria-expanded={isOpen} onClick={() => toggleOpen(b.id)}>
        <span className="brow-rank">{label}</span>
        <span className="brow-name"><span className="brow-title">{b.name}</span><span className="meta"><MetaBits b={b} r={r} /></span></span>
        <Meter v={r.display} />
        <span className={`brow-pct${r.display < 0 ? ' neg' : ''}`}>{pctText(r.display)}</span>
      </button>
      {isOpen && <BoardDetail res={res} r={r} b={b} />}
    </li>
  );
}

function BoardsCard({ res }) {
  const { boardById, view, lang, setView } = useStore(useShallow((s) => ({
    boardById: s.boardById, view: s.view, lang: s.lang, setView: s.setView,
  })));
  const t = T[lang];
  const inView = (r) => inGroup(boardById.get(r.boardId), view.group);
  const shown = res.ranked.filter(inView);
  const low = res.results.filter((r) => r.valid && !r.ranked && res.listed(r) && inView(r));
  const count = (g) => res.ranked.filter((r) => inGroup(boardById.get(r.boardId), g)).length;
  const chip = (g) => (
    <button key={g} type="button" className={`fchip${view.group === g ? ' on' : ''}`} data-action="cat" data-cat={g}
      aria-pressed={view.group === g} onClick={() => setView({ group: g, showAll: false })}>
      {groupLabel(g, lang)}<small>{count(g)}</small>
    </button>
  );
  const dims = ['all', ...DIMS].filter((g) => g === 'all' || g === view.group || count(g));
  const areas = AREAS.filter((a) => a === view.group || count(a));
  return (
    <div className="boards-pane" id="boards">
      <div className="filters" role="group" aria-label={t.dimGroupAria}>{dims.map(chip)}</div>
      {areas.length > 0 && (
        <div className="filters sub" role="group" aria-label={t.areaGroupAria}><span className="filters-label">{t.areaLabel}</span>{areas.map(chip)}</div>
      )}
      <label className="toggle">
        <input type="checkbox" data-action="main-only" checked={view.mainOnly} onChange={(e) => setView({ mainOnly: e.target.checked })} />
        {` ${t.mainOnly}`}
      </label>
      {shown.length
        ? <ol className="brows">{(view.showAll ? shown : shown.slice(0, TOP_ROWS)).map((r, i) => <BoardRow key={r.boardId} res={res} r={r} label={String(i + 1)} />)}</ol>
        : <p className="muted small">{t.noBoardsInGroup(MIN_SHARED)}</p>}
      {shown.length > TOP_ROWS && (
        <button type="button" className="btn ghost more" onClick={() => setView({ showAll: !view.showAll })}>
          {view.showAll ? t.collapse : t.showAll(shown.length)}
        </button>
      )}
      {low.length > 0 && (
        <details className="low" open={view.lowOpen} onToggle={(e) => setView({ lowOpen: e.currentTarget.open })}>
          <summary>{t.lowSummary(low.length, MIN_COVERED, MIN_SHARED - 1)}</summary>
          <ol className="brows">{low.map((r) => <BoardRow key={r.boardId} res={res} r={r} label="·" />)}</ol>
        </details>
      )}
    </div>
  );
}

// ---------- your predicted tier list ----------
function MiniTile({ m, score, mine, p, lab }) {
  const { boardById, lang } = useStore(useShallow((s) => ({ boardById: s.boardById, lang: s.lang })));
  const t = T[lang];
  const lbl = fmtTierLabel(score, lang);
  const content = mine
    ? <><b>{t.miniMine(lbl, score.toFixed(0))}</b><div className="tip-sub">{m.name}</div>
      {p && <div>{t.miniPredSub(fmtTierLabel(p.score, lang), p.score.toFixed(0))}</div>}</>
    : <><b>{t.miniPred(lbl, score.toFixed(0))}</b><div className="tip-sub">{m.name}</div>
      <div>{t.miniPredMeta(p.boards, p.topBoards.map((id) => boardById.get(id)?.shortName ?? id).join(lang === 'zh' ? '、' : ', '))}</div></>;
  return <Tip content={content}><Tile model={m} lab={lab} className={`mini${mine ? ' mine' : ''}`} /></Tip>;
}

function YoursCard({ res }) {
  const { catalog, placed, yoursAll, lang, setView } = useStore(useShallow((s) => ({
    catalog: s.catalog, placed: s.placed, yoursAll: s.view.yoursAll, lang: s.lang, setView: s.setView,
  })));
  const t = T[lang];
  const pool = yoursAll ? catalog.models : catalog.models.filter((m) => m.featured || placed[m.id]);
  const rows = Object.fromEntries(TIERS.map((tier) => [tier, []]));
  let missing = 0;
  for (const m of pool) {
    const mine = placed[m.id];
    const p = res.predicted.get(m.id);
    const score = mine ? mine.score : p?.score;
    if (score === undefined) { missing++; continue; }
    rows[tierOf(score)].push({ m, score, mine, p });
  }
  for (const tier of TIERS) rows[tier].sort((a, b) => b.score - a.score);
  return (
    <div className="yours-pane" id="yours">
      <div className="yours-head">
        <p className="muted small">{t.yoursSubtitle}</p>
        <div className="filters">
          {[[false, t.yoursFeatured], [true, t.yoursAll(catalog.models.length)]].map(([all, label]) => (
            <button key={label} type="button" className={`fchip${yoursAll === all ? ' on' : ''}`} aria-pressed={yoursAll === all} onClick={() => setView({ yoursAll: all })}>{label}</button>
          ))}
        </div>
      </div>
      <div className="mini-tierlist">
        {TIERS.map((tier) => (
          <div className="mini-row" key={tier}>
            <div className="mini-label" style={{ background: TIER_COLORS[tier] }}>{tierName(tier, lang)}</div>
            <div className="mini-body">{rows[tier].map((it) => <MiniTile key={it.m.id} {...it} lab={catalog.labs[it.m.lab]} />)}</div>
          </div>
        ))}
      </div>
      <p className="hint">{missing ? t.yoursMissing(missing) : t.yoursLegend}</p>
    </div>
  );
}

export default function Results({ res, minModels, onCopy, onSave }) {
  const { resTab, lang, setView } = useStore(useShallow((s) => ({ resTab: s.view.resTab, lang: s.lang, setView: s.setView })));
  const t = T[lang];
  if (res.nPlaced < minModels) return <EmptyCard n={res.nPlaced} minModels={minModels} />;
  const tabs = [
    ['overview', t.tabOverview, null],
    ['boards', t.tabBoards, res.ranked.length],
    ['yours', t.tabYours, null],
  ];
  return (
    <>
      <div className="res-tabs" role="tablist" aria-label={t.resultsAria}>
        {tabs.map(([k, label, count]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={resTab === k}
            className={resTab === k ? 'on' : ''}
            onClick={() => setView({ resTab: k })}
          >
            {label}{count !== null && <small>{count}</small>}
          </button>
        ))}
      </div>
      <div className="res-body">
        {resTab === 'overview' && <HeroCard res={res} onCopy={onCopy} onSave={onSave} />}
        {resTab === 'boards' && <BoardsCard res={res} />}
        {resTab === 'yours' && <YoursCard res={res} />}
      </div>
    </>
  );
}
