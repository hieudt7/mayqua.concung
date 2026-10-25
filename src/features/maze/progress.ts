import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { WORLDS } from './maze';

interface MazeProgress {
  /** Levels finished, per child. */
  done: Record<string, number[]>;
  /** Letters the child has helped home, per child (the letter collection). */
  letters: Record<string, string[]>;
  musicOn: boolean;
  complete: (childId: string, level: number, letters: string[]) => void;
  setMusic: (on: boolean) => void;
}

export const useMazeProgress = create<MazeProgress>()(
  persist(
    (set) => ({
      done: {},
      letters: {},
      musicOn: true,
      complete: (childId, level, letters) =>
        set((s) => ({
          done: { ...s.done, [childId]: [...new Set([...(s.done[childId] ?? []), level])] },
          letters: { ...s.letters, [childId]: [...new Set([...(s.letters[childId] ?? []), ...letters])] },
        })),
      setMusic: (musicOn) => set({ musicOn }),
    }),
    { name: 'kd.maze.v3', version: 1 },
  ),
);

/** Level 1 is always open; each next level opens when the one before is finished. */
export const levelUnlocked = (done: number[] | undefined, level: number) => level === 1 || (done ?? []).includes(level - 1);
/** A world opens with its first level. */
export const worldUnlocked = (done: number[] | undefined, worldId: number) => levelUnlocked(done, WORLDS.find((w) => w.id === worldId)!.levels[0]);
