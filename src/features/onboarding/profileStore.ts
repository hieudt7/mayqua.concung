import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ChildProfile, ParentSettings, Region } from '@/shared/types';
import { MASCOT_IDS, type MascotId } from '@/shared/lib/assets';

interface ProfileState {
  children: ChildProfile[];
  activeChildId: string | null;
  settings: ParentSettings;
  createChild: (input: { displayName: string; pronunciationHint?: string; mascot: MascotId }) => string;
  setActiveChild: (id: string) => void;
  grantMascot: (childId: string, mascot: MascotId) => void;
  setActiveMascot: (childId: string, mascot: MascotId) => void;
  updateSettings: (patch: Partial<ParentSettings>) => void;
  deleteChild: (id: string) => void;
}

const newId = () => (globalThis.crypto?.randomUUID?.() ?? `c-${Date.now()}-${Math.random().toString(16).slice(2)}`);

export const useProfileStore = create<ProfileState>()(
  persist(
    (set) => ({
      children: [],
      activeChildId: null,
      settings: { soundOn: true, micEnabled: false, aiEnabled: false, weatherOn: true },
      createChild: ({ displayName, pronunciationHint, mascot }) => {
        const id = newId();
        const child: ChildProfile = {
          id,
          displayName: displayName.trim(),
          pronunciationHint: pronunciationHint?.trim() || undefined,
          activeMascot: mascot,
          ownedMascots: [...MASCOT_IDS], // every companion is unlocked, nothing to buy
          createdAt: new Date().toISOString(),
        };
        set((s) => ({ children: [...s.children, child], activeChildId: id }));
        return id;
      },
      setActiveChild: (id) => set({ activeChildId: id }),
      grantMascot: (childId, mascot) =>
        set((s) => ({ children: s.children.map((c) => (c.id === childId && !c.ownedMascots.includes(mascot) ? { ...c, ownedMascots: [...c.ownedMascots, mascot] } : c)) })),
      setActiveMascot: (childId, mascot) =>
        set((s) => ({ children: s.children.map((c) => (c.id === childId && MASCOT_IDS.includes(mascot) ? { ...c, activeMascot: mascot } : c)) })),
      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      deleteChild: (id) =>
        set((s) => {
          const children = s.children.filter((c) => c.id !== id);
          return { children, activeChildId: s.activeChildId === id ? (children[0]?.id ?? null) : s.activeChildId };
        }),
    }),
    { name: 'kd.profile.v1', version: 1 },
  ),
);

export const selectActiveChild = (s: ProfileState): ChildProfile | null => s.children.find((c) => c.id === s.activeChildId) ?? null;

export const selectRegion = (s: ProfileState): Region => s.settings.region ?? 'north';
