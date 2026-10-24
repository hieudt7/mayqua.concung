import type { ArtState } from './types';

/** Snapshot undo/redo (states are small structured data, not bitmaps). */
export interface History {
  past: ArtState[];
  present: ArtState;
  future: ArtState[];
}

export const MAX_HISTORY = 100;
export const createHistory = (present: ArtState): History => ({ past: [], present, future: [] });
export const commit = (h: History, next: ArtState): History => (next === h.present ? h : { past: [...h.past, h.present].slice(-MAX_HISTORY), present: next, future: [] });
export const undo = (h: History): History => (h.past.length ? { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future] } : h);
export const redo = (h: History): History => (h.future.length ? { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) } : h);
export const canUndo = (h: History) => h.past.length > 0;
export const canRedo = (h: History) => h.future.length > 0;
