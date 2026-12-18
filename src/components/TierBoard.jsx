// The tier board: continuous vertical position (top = 100), free horizontal position.
import { useEffect } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { useShallow } from 'zustand/react/shallow';
import { useStore, clampScore, clamp01 } from '../store.js';
import { snapScore, tierLabel, TIERS, TIER_CENTERS } from '../lib/scoring.js';
import { TIER_COLORS } from '../lib/format.js';
import { T, tierName, fmtTierLabel } from '../lib/i18n.js';
import { Tile, Tip } from './Tile.jsx';

// Where a point lands: score (snapped when right at a tier's middle) and x (0..1), or null if outside.
export function dropPos(dropEl, cx, cy) {
  if (!dropEl) return null;
  const r = dropEl.getBoundingClientRect();
  if (cx < r.left || cx > r.right || cy < r.top || cy > r.bottom) return null;
  const { score, snapped } = snapScore(clampScore((1 - (cy - r.top) / r.height) * 100));
  const edge = parseFloat(getComputedStyle(dropEl).getPropertyValue('--tile')) / 2 + 6;
  return { score, snapped, x: clamp01((cx - r.left - edge) / Math.max(1, r.width - 2 * edge)) };
}

function guideText(pos, lang) {
  const t = T[lang];
  const tierIdx = pos.snapped !== null ? TIER_CENTERS.indexOf(pos.snapped) : -1;
  if (tierIdx >= 0) return t.centerSnap(tierName(TIERS[tierIdx], lang));
  const raw = tierLabel(pos.score);
  const label = fmtTierLabel(pos.score, lang);
  return raw.includes('/') ? t.onLine(label, pos.score.toFixed(0)) : `${label} · ${pos.score.toFixed(0)}`;
}

function PlacedTile({ id, p, model, lab, selected, suppressClick }) {
  const { select, remove, nudge, lang } = useStore(useShallow((s) => ({
    select: s.select, remove: s.remove, nudge: s.nudge, lang: s.lang,
  })));
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: `board:${id}`, data: { id, fromBoard: true } });
  const onKeyDown = (e) => {
    const step = e.shiftKey ? 5 : 1;
    if (e.key === 'ArrowUp') nudge(id, step, 0);
    else if (e.key === 'ArrowDown') nudge(id, -step, 0);
    else if (e.key === 'ArrowLeft') nudge(id, 0, -0.04);
    else if (e.key === 'ArrowRight') nudge(id, 0, 0.04);
    else if (e.key === 'Delete' || e.key === 'Backspace') remove(id);
    else return;
    e.preventDefault();
  };
  return (
    <Tip content={<>
      <b>{`${fmtTierLabel(p.score, lang)} · ${p.score.toFixed(0)}`}</b>
      <div className="tip-sub">{model.name}</div>
    </>}>
      <Tile
        ref={setNodeRef}
        model={model}
        lab={lab}
        {...attributes}
        {...listeners}
        className={`${selected ? 'selected' : ''}${isDragging ? ' dragging-origin' : ''}`}
        style={{ left: `calc(var(--tile) / 2 + 6px + ${p.x} * (100% - var(--tile) - 12px))`, top: `${100 - p.score}%` }}
        onClick={() => { if (!suppressClick.current) select(id); }}
        onKeyDown={onKeyDown}
      >
        <button
          type="button"
          className="tile-x"
          tabIndex={-1}
          aria-label={T[lang].removeModel(model.name)}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => { e.stopPropagation(); remove(id); }}
        >×</button>
      </Tile>
    </Tip>
  );
}

export default function TierBoard({ boardRef, dropRef, guide, setGuide, suppressClick }) {
  const { placed, modelById, labs, selected, pending, focusId, lang, place, cancel } = useStore(useShallow((s) => ({
    placed: s.placed, modelById: s.modelById, labs: s.catalog.labs, selected: s.selected, pending: s.pending,
    focusId: s.focusId, lang: s.lang, place: s.place, cancel: s.cancel,
  })));

  useEffect(() => {
    if (focusId) dropRef.current?.querySelector(`.tile[data-id="${CSS.escape(focusId)}"]`)?.focus();
  }, [focusId, placed, dropRef]);

  const onClick = (e) => {
    if (suppressClick.current || e.target.closest('.tile')) return;
    if (pending) {
      const pos = dropPos(dropRef.current, e.clientX, e.clientY);
      if (pos) place(pending, pos.score, pos.x);
      setGuide(null);
    } else if (selected) cancel();
  };
  const hot = guide && guide.snapped !== null ? TIER_CENTERS.indexOf(guide.snapped) : -1;

  return (
    <div className={`tierlist${pending ? ' placing' : ''}`} id="board" ref={boardRef}>
      {TIERS.map((t, i) => (
        <div className={`tier-row${i === hot ? ' hot' : ''}`} key={t}>
          <div className="tier-label" style={{ background: TIER_COLORS[t] }}>{tierName(t, lang)}</div>
          <div className="tier-body" />
        </div>
      ))}
      <div
        className="drop"
        id="drop"
        ref={dropRef}
        aria-label={T[lang].boardAria}
        onClick={onClick}
        onPointerMove={(e) => { if (pending) setGuide(dropPos(dropRef.current, e.clientX, e.clientY)); }}
        onPointerLeave={() => { if (pending) setGuide(null); }}
      >
        {Object.entries(placed).map(([id, p]) => {
          const m = modelById.get(id);
          return <PlacedTile key={id} id={id} p={p} model={m} lab={labs[m.lab]} selected={selected === id} suppressClick={suppressClick} />;
        })}
      </div>
      {guide && (
        <div className={`guide${guide.snapped !== null ? ' snap' : ''}`} id="guide" style={{ top: `${100 - guide.score}%` }}>
          <span>{guideText(guide, lang)}</span>
        </div>
      )}
    </div>
  );
}
