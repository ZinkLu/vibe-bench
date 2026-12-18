import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { DndContext, DragOverlay, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { useShallow } from 'zustand/react/shallow';
import { useStore, saveState } from './store.js';
import { useResults } from './useResults.js';
import { MIN_SHARED } from './lib/scoring.js';
import { T } from './lib/i18n.js';
import TierBoard, { dropPos } from './components/TierBoard.jsx';
import Pool from './components/Pool.jsx';
import Results from './components/Results.jsx';
import ShareCard from './components/ShareCard.jsx';
import MethodModal from './components/Footer.jsx';
import { Tile } from './components/Tile.jsx';

const MIN_MODELS = MIN_SHARED;

const pointerOf = (e) => ({ x: e.activatorEvent.clientX + e.delta.x, y: e.activatorEvent.clientY + e.delta.y });
const centerOnPointer = ({ activatorEvent, draggingNodeRect: r, transform }) => (activatorEvent && r
  ? { ...transform, x: transform.x + activatorEvent.clientX - r.left - r.width / 2, y: transform.y + activatorEvent.clientY - r.top - r.height / 2 }
  : transform);

export default function App() {
  const { catalog, placed, pending, modelById, toast, lang, place, remove, reset, flash, toggleLang } = useStore(useShallow((s) => ({
    catalog: s.catalog, placed: s.placed, pending: s.pending, modelById: s.modelById, toast: s.toast, lang: s.lang,
    place: s.place, remove: s.remove, reset: s.reset, flash: s.flash, toggleLang: s.toggleLang,
  })));
  const t = T[lang];
  const res = useResults();
  const boardRef = useRef(null);
  const dropRef = useRef(null);
  const shareRef = useRef(null);
  const suppressClick = useRef(false);
  const [guide, setGuide] = useState(null);
  const [drag, setDrag] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [methodOpen, setMethodOpen] = useState(false);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  const n = Object.keys(placed).length;

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      const s = useStore.getState();
      if (s.pending || s.selected) { s.cancel(); setGuide(null); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  async function copyLink() {
    saveState(useStore.getState());
    try {
      await navigator.clipboard.writeText(location.href);
      flash(t.linkCopied);
    } catch {
      window.prompt(t.copyFallback, location.href);
    }
  }

  async function saveImage() {
    if (exporting) return;
    flushSync(() => setExporting(true));
    try {
      const { toPng } = await import('html-to-image');
      const url = await toPng(shareRef.current, { pixelRatio: 2 });
      const a = document.createElement('a');
      a.href = url;
      a.download = lang === 'en' ? 'vibe-rank-your-benchmark.png' : 'rank-your-benchmark.png';
      a.click();
    } catch (err) {
      console.error(err);
      flash(t.exportFailed);
    } finally {
      setExporting(false);
    }
  }

  const endDrag = () => {
    setDrag(null);
    setGuide(null);
    document.body.classList.remove('dragging');
    suppressClick.current = true;
    setTimeout(() => { suppressClick.current = false; }, 0);
  };

  const pendingModel = pending ? modelById.get(pending) : null;
  const dragModel = drag ? modelById.get(drag.id) : null;

  return (
    <DndContext
      sensors={sensors}
      autoScroll={false}
      onDragStart={(e) => { setDrag(e.active.data.current); document.body.classList.add('dragging'); }}
      onDragMove={(e) => { const pt = pointerOf(e); setGuide(dropPos(dropRef.current, pt.x, pt.y)); }}
      onDragEnd={(e) => {
        const pt = pointerOf(e);
        const pos = dropPos(dropRef.current, pt.x, pt.y);
        const { id, fromBoard } = e.active.data.current;
        if (pos) place(id, pos.score, pos.x);
        else if (fromBoard) remove(id);
        endDrag();
      }}
      onDragCancel={endDrag}
    >
      <div className={`shell lang-${lang}`}>
        <header className="topbar">
          <div className="brand">
            <img className="brand-icon" src="/favicon.svg" alt="" width="22" height="22" />
            <h1>{t.title}</h1>
            <span className="tagline">{t.tagline}</span>
          </div>
          <div className="topbar-status" id="count" aria-live="polite">
            {pendingModel
              ? <span className="status-pending">{t.pendingPrompt(pendingModel.name)}<small>{t.escCancel}</small></span>
              : <span className="status-count"><b>{t.placedCount(n)}</b>{n < MIN_MODELS && <small>{` / ${MIN_MODELS}`}</small>}</span>}
          </div>
          <div className="topbar-actions">
            <button id="share" className="btn" type="button" disabled={n < MIN_MODELS} onClick={copyLink}>{t.copyLink}</button>
            <button id="image" className="btn ghost" type="button" disabled={n < MIN_MODELS || exporting} onClick={saveImage}>{t.saveImage}</button>
            <button id="reset" className="btn ghost" type="button" disabled={!n} onClick={() => { if (n && window.confirm(t.clearConfirm)) reset(); }}>{t.clear}</button>
            <button className="btn ghost how-btn" type="button" onClick={() => setMethodOpen(true)}>{t.howItWorks}</button>
            <button className="btn ghost lang-btn" type="button" aria-label="Switch language" onClick={toggleLang}>
              {lang === 'zh' ? 'EN' : '中文'}
            </button>
          </div>
        </header>

        <main className="workbench">
          <aside className="pane pane-pool">
            <Pool suppressClick={suppressClick} />
          </aside>
          <section className="pane pane-board" aria-label={t.boardAria}>
            <TierBoard
              boardRef={boardRef}
              dropRef={dropRef}
              guide={guide}
              setGuide={setGuide}
              suppressClick={suppressClick}
            />
          </section>
          <section className="pane pane-results" id="results" aria-label={t.resultsAria}>
            <Results res={res} minModels={MIN_MODELS} onCopy={copyLink} onSave={saveImage} />
          </section>
        </main>
      </div>

      <MethodModal open={methodOpen} onClose={() => setMethodOpen(false)} />

      <DragOverlay dropAnimation={null} modifiers={[centerOnPointer]}>
        {dragModel && (
          <Tile model={dragModel} lab={catalog.labs[dragModel.lab]} className="lifted">
            {!guide && <span className="ghost-tag">{drag.fromBoard ? t.dragOffRemove : t.dragIntoBoard}</span>}
          </Tile>
        )}
      </DragOverlay>
      {toast && <div className="toast" role="status">{toast}</div>}
      {exporting && <ShareCard res={res} cardRef={shareRef} />}
    </DndContext>
  );
}
