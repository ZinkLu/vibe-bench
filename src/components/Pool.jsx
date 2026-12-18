// The model pool: popular new models or all, filtered by lab or search.
import { useDraggable } from '@dnd-kit/core';
import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../store.js';
import { T } from '../lib/i18n.js';
import { Tile, Tip, Logo } from './Tile.jsx';

function PoolTile({ model, lab, pending, nPlaced, suppressClick, lang }) {
  const { pick, place } = useStore(useShallow((s) => ({ pick: s.pick, place: s.place })));
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: `pool:${model.id}`, data: { id: model.id, fromBoard: false } });
  const t = T[lang];
  return (
    <Tip content={<>
      <b>{model.name}</b>
      <div className="tip-sub">{`${lab?.name ?? model.lab} · ${t.released(model.releaseDate)}${model.openWeights ? ` · ${t.openWeights}` : ''}`}</div>
      <div>{t.boardsCount(model.boards)}</div>
    </>}>
      <Tile
        ref={setNodeRef}
        model={model}
        lab={lab}
        {...attributes}
        {...listeners}
        className={`${pending ? 'pending' : ''}${isDragging ? ' dragging-origin' : ''}`}
        onClick={() => { if (!suppressClick.current) pick(model.id); }}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' && e.key !== ' ') return;
          e.preventDefault();
          place(model.id, 50, (nPlaced * 0.37 + 0.1) % 1, true);
        }}
      />
    </Tip>
  );
}

export default function Pool({ suppressClick }) {
  const { catalog, placed, pending, view, lang, setView } = useStore(useShallow((s) => ({
    catalog: s.catalog, placed: s.placed, pending: s.pending, view: s.view, lang: s.lang, setView: s.setView,
  })));
  const t = T[lang];
  const q = view.query.trim().toLowerCase();
  const featured = catalog.models.filter((m) => m.featured);
  const base = q
    ? catalog.models.filter((m) => `${m.name} ${catalog.labs[m.lab]?.name ?? ''} ${m.id}`.toLowerCase().includes(q))
    : view.pool === 'featured' ? featured : catalog.models;
  const counts = new Map();
  for (const m of base) counts.set(m.lab, (counts.get(m.lab) ?? 0) + 1);
  const lab = view.lab && counts.has(view.lab) ? view.lab : null;
  const tray = base.filter((m) => (!lab || m.lab === lab) && !placed[m.id]);
  const nPlaced = Object.keys(placed).length;

  return (
    <section className="pool" aria-label={t.poolAria}>
      <div className="pool-head">
        <div className="tabs">
          {[['featured', t.featured, featured.length], ['all', t.allModels, catalog.models.length]].map(([k, label, n]) => {
            const on = !q && view.pool === k;
            return (
              <button type="button" key={k} data-pool={k} className={on ? 'on' : ''} aria-pressed={on}
                onClick={() => setView({ pool: k, lab: null, query: '' })}>
                {label} <small>{n}</small>
              </button>
            );
          })}
        </div>
        <input id="search" type="search" placeholder={t.searchPlaceholder} autoComplete="off" aria-label={t.searchPlaceholder}
          value={view.query} onChange={(e) => setView({ query: e.target.value, lab: null })} />
      </div>
      <div className="labs" id="labs">
        <button type="button" className={`lab-chip all${lab ? '' : ' on'}`} aria-pressed={!lab} onClick={() => setView({ lab: null })}>{t.allLabs}</button>
        {[...counts].sort((a, b) => b[1] - a[1]).map(([l, n]) => (
          <button type="button" key={l} className={`lab-chip${lab === l ? ' on' : ''}`} aria-pressed={lab === l} onClick={() => setView({ lab: l })}>
            <span className="lab-logo"><Logo model={base.find((m) => m.lab === l)} lab={catalog.labs[l]} className="lab-img" /></span>
            {catalog.labs[l]?.name ?? l}<small>{n}</small>
          </button>
        ))}
      </div>
      <div className="pool-tiles" id="tray">
        {tray.length
          ? tray.map((m) => (
            <PoolTile key={m.id} model={m} lab={catalog.labs[m.lab]} pending={pending === m.id} nPlaced={nPlaced} suppressClick={suppressClick} lang={lang} />
          ))
          : <p className="muted empty-pool">{q ? t.noMatch : t.poolDone}</p>}
      </div>
    </section>
  );
}
