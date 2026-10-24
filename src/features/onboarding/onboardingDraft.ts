import { create } from 'zustand';
import type { MascotId } from '@/shared/lib/assets';

/** Transient (not persisted) draft shared by the two onboarding steps. */
export const useOnboardingDraft = create<{ mascot: MascotId | null; setMascot: (m: MascotId) => void }>((set) => ({
  mascot: null,
  setMascot: (mascot) => set({ mascot }),
}));
