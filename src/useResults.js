// Every board compared with your placements, your headline, and your predicted tier list.
import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useStore } from './store.js';
import {
  rankBoards, predictPlacements, predictionBoards, profile, confidence, spread, MIN_SPREAD,
} from './lib/scoring.js';

export function computeResults({ catalog, boardById, placed, use, mainOnly }) {
  const scores = Object.fromEntries(Object.entries(placed).map(([id, p]) => [id, p.score]));
  const nPlaced = Object.keys(scores).length;
  const results = rankBoards(scores, catalog.boards);
  // Shown "match": r discounted by how many of your models the board covers, scaled so that a board
  // covering all of them with the same shape reads 100%. Same order as the ranking.
  for (const r of results) if (r.valid) r.display = r.score / confidence(nPlaced);
  // The headline and the list follow the "main boards only" switch.
  const listed = (r) => !mainOnly || !boardById.get(r.boardId).parent;
  const prof = profile(results.filter(listed), catalog.boards, { use });
  return {
    scores,
    nPlaced,
    results,
    listed,
    ranked: results.filter((r) => r.ranked && listed(r)), // shares >= MIN_SHARED of your models
    profile: prof,
    predicted: predictPlacements(results, predictionBoards(catalog.boards, prof.dim)),
    flat: spread(Object.values(scores)) < MIN_SPREAD,
  };
}

export function useResults() {
  const s = useStore(useShallow((st) => ({
    catalog: st.catalog, boardById: st.boardById, placed: st.placed, use: st.use, mainOnly: st.view.mainOnly,
  })));
  return useMemo(() => computeResults(s), [s.catalog, s.boardById, s.placed, s.use, s.mainOnly]); // eslint-disable-line react-hooks/exhaustive-deps
}
