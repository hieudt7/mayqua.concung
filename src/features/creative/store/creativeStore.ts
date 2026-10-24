import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Hand, NailShape } from '../data/nails';
import type { ArtState } from '../painting/types';

export interface Draft {
  state: ArtState;
  hand?: Hand;
  shape?: NailShape;
  updatedAt: string;
}
export interface AlbumEntry {
  id: string;
  kind: 'coloring' | 'nails' | 'statue';
  /** Coloring page id (coloring) or the hand (nails). */
  refId: string;
  title: string;
  state: ArtState;
  hand?: Hand;
  shape?: NailShape;
  /** Statues: a small JPEG picture of the finished statue. */
  image?: string;
  createdAt: string;
}
interface ChildCreative {
  /** Colours the child mixed and kept (statue game), as #rrggbb. */
  mixes: string[];
  /** Work in progress, one per picture ("coloring:<pageId>") and one for the nails. */
  drafts: Record<string, Draft>;
  album: AlbumEntry[];
}
interface CreativeStore {
  byChild: Record<string, ChildCreative>;
  saveDraft: (childId: string, key: string, draft: Draft) => void;
  clearDraft: (childId: string, key: string) => void;
  addAlbum: (childId: string, entry: AlbumEntry) => void;
  removeAlbum: (childId: string, id: string) => void;
  addMix: (childId: string, hex: string) => void;
  clearMixes: (childId: string) => void;
}

const none = (): ChildCreative => ({ drafts: {}, album: [], mixes: [] });
export const MAX_MIXES = 6;
export const draftKey = (kind: 'coloring' | 'nails', refId = '') => (kind === 'coloring' ? `coloring:${refId}` : 'nails');

/** Local-only storage (localStorage) for drafts and the album, per child. */
export const useCreativeStore = create<CreativeStore>()(
  persist(
    (set) => ({
      byChild: {},
      saveDraft: (childId, key, draft) => set((s) => { const c = s.byChild[childId] ?? none(); return { byChild: { ...s.byChild, [childId]: { ...c, drafts: { ...c.drafts, [key]: draft } } } }; }),
      clearDraft: (childId, key) => set((s) => { const c = s.byChild[childId] ?? none(); const { [key]: _d, ...drafts } = c.drafts; return { byChild: { ...s.byChild, [childId]: { ...c, drafts } } }; }),
      addAlbum: (childId, entry) => set((s) => { const c = s.byChild[childId] ?? none(); return { byChild: { ...s.byChild, [childId]: { ...c, album: [entry, ...c.album] } } }; }),
      addMix: (childId, hex) => set((s) => { const c = { ...none(), ...s.byChild[childId] }; const mixes = [hex, ...c.mixes.filter((m) => m !== hex)].slice(0, MAX_MIXES); return { byChild: { ...s.byChild, [childId]: { ...c, mixes } } }; }),
      clearMixes: (childId) => set((s) => { const c = { ...none(), ...s.byChild[childId] }; return { byChild: { ...s.byChild, [childId]: { ...c, mixes: [] } } }; }),
      removeAlbum: (childId, id) => set((s) => { const c = s.byChild[childId] ?? none(); return { byChild: { ...s.byChild, [childId]: { ...c, album: c.album.filter((a) => a.id !== id) } } }; }),
    }),
    { name: 'kd.creative.v1', version: 1 },
  ),
);

export const selectChild = (childId: string) => (s: CreativeStore): ChildCreative => s.byChild[childId] ?? none();
