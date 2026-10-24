import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Slot = 'cap' | 'bow' | 'crown' | 'clip' | 'shirt' | 'prize';
export interface Accessory { id: string; label: string; sprite: string; slot: Slot }

/** What a finished race can give (all cut from the Bunny Racing art). */
export const ACCESSORIES: Accessory[] = [
  { id: 'cap-blue', label: 'Mũ thể thao xanh', sprite: 'acc-cap-blue', slot: 'cap' },
  { id: 'cap-yellow', label: 'Mũ thể thao vàng', sprite: 'acc-cap-yellow', slot: 'cap' },
  { id: 'cap-green', label: 'Mũ thể thao xanh lá', sprite: 'acc-cap-green', slot: 'cap' },
  { id: 'bow-pink', label: 'Nơ hồng', sprite: 'acc-bow-pink', slot: 'bow' },
  { id: 'bow-blue', label: 'Nơ xanh', sprite: 'acc-bow-blue', slot: 'bow' },
  { id: 'crown', label: 'Vương miện', sprite: 'acc-crown', slot: 'crown' },
  { id: 'clip-strawberry', label: 'Kẹp tóc dâu tây', sprite: 'acc-clip-strawberry', slot: 'clip' },
  { id: 'clip-star', label: 'Kẹp tóc ngôi sao', sprite: 'acc-clip-star', slot: 'clip' },
  { id: 'clip-carrot', label: 'Kẹp tóc cà rốt', sprite: 'acc-clip-carrot', slot: 'clip' },
  { id: 'shirt-blue', label: 'Bộ đồ thể thao xanh', sprite: 'acc-shirt-blue', slot: 'shirt' },
  { id: 'shirt-yellow', label: 'Bộ đồ thể thao vàng', sprite: 'acc-shirt-yellow', slot: 'shirt' },
  { id: 'shirt-pink', label: 'Bộ đồ thể thao hồng', sprite: 'acc-shirt-pink', slot: 'shirt' },
  { id: 'shirt-green', label: 'Bộ đồ thể thao xanh lá', sprite: 'acc-shirt-green', slot: 'shirt' },
  { id: 'medal', label: 'Huy chương vàng', sprite: 'acc-medal', slot: 'prize' },
  { id: 'trophy', label: 'Cúp vô địch', sprite: 'acc-trophy', slot: 'prize' },
];
export const accessoryById = (id: string) => ACCESSORIES.find((a) => a.id === id);

/** A prize the child does not have yet (random); null once the whole collection is complete. */
export function pickReward(owned: string[], rng: () => number = Math.random): Accessory | null {
  const left = ACCESSORIES.filter((a) => !owned.includes(a.id));
  return left.length ? left[Math.floor(rng() * left.length)] : null;
}

/** One thing worn at a time for each of cap/bow/crown/clip (head) and shirt; prizes are only collected. */
export type WornSlot = 'head' | 'shirt';
export const wornSlot = (a: Accessory): WornSlot | null => (a.slot === 'shirt' ? 'shirt' : a.slot === 'prize' ? null : 'head');

interface RewardState {
  owned: Record<string, string[]>;
  worn: Record<string, Partial<Record<WornSlot, string>>>;
  musicOn: boolean;
  add: (childId: string, id: string) => void;
  /** Puts the accessory on, or takes it off if it is already worn. */
  toggleWear: (childId: string, id: string) => void;
  setMusic: (on: boolean) => void;
}

export const useRaceRewards = create<RewardState>()(
  persist(
    (set) => ({
      owned: {},
      worn: {},
      musicOn: true,
      add: (childId, id) => set((s) => ((s.owned[childId] ?? []).includes(id) ? s : { owned: { ...s.owned, [childId]: [...(s.owned[childId] ?? []), id] } })),
      toggleWear: (childId, id) =>
        set((s) => {
          const slot = wornSlot(accessoryById(id)!);
          if (!slot || !(s.owned[childId] ?? []).includes(id)) return s;
          const mine = { ...(s.worn[childId] ?? {}) };
          if (mine[slot] === id) delete mine[slot]; else mine[slot] = id;
          return { worn: { ...s.worn, [childId]: mine } };
        }),
      setMusic: (musicOn) => set({ musicOn }),
    }),
    { name: 'kd.bunnyrace.v1', version: 1 },
  ),
);
