import { useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useStore } from '../store.js';
import { MIN_SHARED } from '../lib/scoring.js';
import { T } from '../lib/i18n.js';

export default function MethodModal({ open, onClose }) {
  const { catalog, lang } = useStore(useShallow((s) => ({ catalog: s.catalog, lang: s.lang })));
  const t = T[lang];

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const ex = catalog.excluded.counts;
  const thin = (ex['no spread'] ?? 0) + (ex['too few models'] ?? 0) + (ex['too few current models'] ?? 0);
  const sources = new Set(catalog.boards.map((b) => b.source)).size;

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="method-title" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2 id="method-title">{t.modalTitle}</h2>
          <button type="button" className="modal-close" aria-label={t.modalClose} onClick={onClose}>×</button>
        </div>
        <div className="modal-body">
          <p><b>{t.modalAlgoTitle}　</b>{t.modalAlgoBody(MIN_SHARED)}</p>
          <p><b>{t.modalDimTitle}　</b>{t.modalDimBody}</p>
          <p>
            <b>{t.modalDataTitle}　</b>
            <a href="https://mypriors.com/tools" target="_blank" rel="noopener noreferrer">Priors Open Data</a>
            {' · '}
            {t.modalDataBody(
              catalog.source.snapshotDate ?? '—',
              sources,
              catalog.boards.length,
              catalog.models.length,
              ex['stale: no Opus 5 / GPT-6'] ?? 0,
              ex.duplicate ?? 0,
              thin,
            )}
          </p>
          <p>{t.modalCredits}</p>
        </div>
      </div>
    </div>
  );
}
