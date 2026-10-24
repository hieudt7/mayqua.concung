import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { FurnitureInstance } from '../types';

export interface HouseSave {
  schema: 1;
  /** Monotonic counter bumped on every save; used to detect conflicts between two devices. */
  layoutVersion: number;
  updatedAt: string;
  placements: FurnitureInstance[];
  roomStyles: Record<string, { wallColorId: string; wallpaperId?: string | null; floorMaterialId: string }>;
}

/** Storage port; the app uses the zustand/localStorage implementation below. */
export interface HouseRepository {
  load(childId: string): HouseSave | null;
  save(childId: string, save: Omit<HouseSave, 'schema' | 'layoutVersion' | 'updatedAt'> & { baseVersion: number }): HouseSave;
}

/** Zustand store persisted to localStorage (key "kd.house.v1"): one saved layout per child. */
export const useHouseSaves = create<{ byChild: Record<string, HouseSave> }>()(persist(() => ({ byChild: {} }), { name: 'kd.house.v1', version: 1 }));

const isSave = (v: unknown): v is HouseSave => {
  const s = v as HouseSave;
  return !!s && s.schema === 1 && typeof s.layoutVersion === 'number' && Array.isArray(s.placements) && typeof s.roomStyles === 'object';
};

export const localHouseRepository: HouseRepository = {
  load(childId) {
    const v = useHouseSaves.getState().byChild[childId];
    return isSave(v) ? v : null;
  },
  save(childId, input) {
    const current = this.load(childId);
    const save: HouseSave = {
      schema: 1,
      layoutVersion: Math.max(current?.layoutVersion ?? 0, input.baseVersion) + 1,
      updatedAt: new Date().toISOString(),
      placements: input.placements,
      roomStyles: input.roomStyles,
    };
    useHouseSaves.setState((s) => ({ byChild: { ...s.byChild, [childId]: save } }));
    return save;
  },
};
