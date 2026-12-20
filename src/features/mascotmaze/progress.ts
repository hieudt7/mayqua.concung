import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface MascotMazeProgress {
  /** The best rating (1–3 stars) of every level finished, per child. */
  best: Record<string, Record<number, number>>;
  musicOn: boolean;
  complete: (childId: string, level: number, stars: number) => void;
  setMusic: (on: boolean) => void;
}

export const useMascotMazeProgress = create<MascotMazeProgress>()(
  persist(
    (set) => ({
      best: {},
      musicOn: true,
      complete: (childId, level, stars) =>
        set((s) => ({ best: { ...s.best, [childId]: { ...s.best[childId], [level]: Math.max(stars, s.best[childId]?.[level] ?? 0) } } })),
      setMusic: (musicOn) => set({ musicOn }),
    }),
    { name: 'kd.mascotmaze.v1', version: 1 },
  ),
);

/** Level 1 is always open; each next level opens when the one before is finished. */
export const levelUnlocked = (best: Record<number, number> | undefined, level: number) => level === 1 || (best?.[level - 1] ?? 0) > 0;
