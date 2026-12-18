// The shareable PNG: your tier list and the boards you're most like. Rendered off-screen only while
// saving, then turned into an image with html-to-image.
import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../store.js';
import { TIERS } from '../lib/scoring.js';
import { TIER_COLORS, pctText } from '../lib/format.js';
import { T, tierName, dimLabel, areaLabel } from '../lib/i18n.js';
import { Tile } from './Tile.jsx';

export default function ShareCard({ res, cardRef }) {
  const { catalog, placed, modelById, boardById, use, lang } = useStore(useShallow((s) => ({
    catalog: s.catalog, placed: s.placed, modelById: s.modelById, boardById: s.boardById, use: s.use, lang: s.lang,
  })));
  const t = T[lang];
  const ok = !res.flat && res.profile.top;
  const dim = ok ? res.profile.dim : null;
  return (
    <div className="share-offscreen" aria-hidden="true">
      <div className={`share-card lang-${lang}`} ref={cardRef}>
        <div className="share-title">{t.shareTitle}</div>
        <div className="share-sub">{`${t.title} · ${catalog.source.snapshotDate ?? ''}`}</div>
        <div className="share-board">
          {TIERS.map((tier) => (
            <div className="share-row" key={tier}>
              <div className="share-label" style={{ background: TIER_COLORS[tier] }}>{tierName(tier, lang)}</div>
              <div className="share-body" />
            </div>
          ))}
          <div className="share-drop">
            {Object.entries(placed).sort((a, b) => a[1].score - b[1].score).map(([id, p]) => {
              const m = modelById.get(id);
              return (
                <Tile key={id} model={m} lab={catalog.labs[m.lab]}
                  style={{ left: `calc(var(--tile) / 2 + 8px + ${p.x} * (100% - var(--tile) - 16px))`, top: `${100 - p.score}%` }} />
              );
            })}
          </div>
        </div>
        <div className="share-head">
          {dim ? t.shareHeadDim(dimLabel(dim, lang), use ? areaLabel(use, lang) : '') : t.shareHeadDefault}
        </div>
        <div className="share-boards">
          {ok && res.ranked.slice(0, 3).map((r, i) => (
            <div className="share-b" key={r.boardId}>
              <div className="share-b-line"><span>{`${i + 1}. ${boardById.get(r.boardId).shortName}`}</span><b>{pctText(r.display)}</b></div>
              <div className="share-bar"><i style={{ width: `${Math.max(0, Math.min(1, r.display)) * 100}%` }} /></div>
            </div>
          ))}
        </div>
        <div className="share-note">{t.shareNote(res.nPlaced, catalog.boards.length)}</div>
      </div>
    </div>
  );
}
