import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface FavState {
  byChild: Record<string, string[]>;
  toggle: (childId: string, itemId: string) => void;
}

/** Furniture the child hearted ("Yêu thích" tab), saved per child in localStorage. */
export const useFavorites = create<FavState>()(
  persist(
    (set) => ({
      byChild: {},
      toggle: (childId, itemId) =>
        set((s) => {
          const cur = s.byChild[childId] ?? [];
          return { byChild: { ...s.byChild, [childId]: cur.includes(itemId) ? cur.filter((x) => x !== itemId) : [...cur, itemId] } };
        }),
    }),
    { name: 'kd.favorites.v1', version: 1 },
  ),
);
