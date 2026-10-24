import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { emptyLearning, type ChildLearning } from '../engine/progress';

interface LearningState {
  byChild: Record<string, ChildLearning>;
  set: (childId: string, data: ChildLearning) => void;
}

export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const useLearningStore = create<LearningState>()(
  persist(
    (set) => ({
      byChild: {},
      set: (childId, data) => set((s) => ({ byChild: { ...s.byChild, [childId]: data } })),
    }),
    { name: 'kd.learning.v1', version: 1 },
  ),
);

/** Returns the child's progress, rolling the daily counters over at local midnight. */
export function getLearning(childId: string, now: Date = new Date()): ChildLearning {
  const cur = useLearningStore.getState().byChild[childId] ?? emptyLearning(dayKey(now));
  return cur.daily.date === dayKey(now) ? cur : { ...cur, daily: { date: dayKey(now), earned: 0, sessionBonuses: 0 } };
}
