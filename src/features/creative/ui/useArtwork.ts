import { useCallback, useEffect, useRef, useState } from 'react';
import { canRedo, canUndo, commit, createHistory, redo, undo, type History } from '../painting/history';
import { emptyState, isEmpty } from '../painting/ops';
import type { ArtState } from '../painting/types';
import { useCreativeStore, type Draft } from '../store/creativeStore';

/** History for one picture plus autosave of the work in progress (local drafts). */
export function useArtwork(childId: string, key: string, initial: ArtState, extra?: () => Partial<Draft>) {
  const [h, setH] = useState<History>(() => createHistory(initial));
  const extraRef = useRef(extra);
  extraRef.current = extra;
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => {
      const store = useCreativeStore.getState();
      if (isEmpty(h.present)) store.clearDraft(childId, key);
      else store.saveDraft(childId, key, { state: h.present, updatedAt: new Date().toISOString(), ...extraRef.current?.() });
    }, 300);
    return () => clearTimeout(t);
  }, [h.present, childId, key]);

  return {
    state: h.present,
    commit: useCallback((n: ArtState) => setH((c) => commit(c, n)), []),
    undo: useCallback(() => setH(undo), []),
    redo: useCallback(() => setH(redo), []),
    reset: useCallback(() => setH((c) => commit(c, emptyState())), []),
    canUndo: canUndo(h),
    canRedo: canRedo(h),
  };
}
