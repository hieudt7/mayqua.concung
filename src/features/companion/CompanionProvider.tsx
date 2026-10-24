import { createContext, useCallback, useContext, useMemo, useReducer, useRef, type ReactNode } from 'react';
import { initialMascotState, mascotReducer, spriteFor, type MascotEvent, type MascotState } from './animation/MascotStateMachine';
import { lineFor, nameForSpeech } from './lines';
import { speak, stopSpeaking, voiceFor } from './audio/TextToSpeech';
import { selectActiveChild, useProfileStore } from '@/features/onboarding/profileStore';
import type { SpriteState, MascotId } from '@/shared/lib/assets';

interface CompanionApi {
  state: MascotState;
  sprite: SpriteState;
  mascot: MascotId;
  childName: string;
  emit: (event: MascotEvent, opts?: { silent?: boolean }) => void;
  /** Speak free text with the mascot in TALKING state (respects the parent's sound setting). */
  say: (text: string, event?: MascotEvent, opts?: { voice?: string; onEnd?: () => void }) => void;
  silence: () => void;
}

const Ctx = createContext<CompanionApi | null>(null);

export function CompanionProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(mascotReducer, initialMascotState);
  const child = useProfileStore(selectActiveChild);
  const soundOn = useProfileStore((s) => s.settings.soundOn);
  const mascot = child?.activeMascot ?? 'bunny';
  const childName = child ? nameForSpeech(child.displayName, child.pronunciationHint) : 'bé';
  const speechToken = useRef(0);

  const say = useCallback(
    (text: string, event?: MascotEvent, opts?: { voice?: string; onEnd?: () => void }) => {
      if (event) dispatch(event);
      if (!soundOn) return;
      const token = ++speechToken.current;
      speak(text, {
        voice: opts?.voice ?? voiceFor(mascot),
        onEnd: () => {
          if (token !== speechToken.current) return;
          dispatch('SPEECH_END');
          opts?.onEnd?.();
        },
      });
    },
    [soundOn, mascot],
  );

  const emit = useCallback(
    (event: MascotEvent, opts?: { silent?: boolean }) => {
      const line = opts?.silent ? null : lineFor(event, childName);
      if (line) say(line, event);
      else dispatch(event);
    },
    [childName, say],
  );

  const silence = useCallback(() => {
    speechToken.current++;
    stopSpeaking();
    dispatch('SPEECH_END');
  }, []);

  const value = useMemo<CompanionApi>(
    () => ({ state, sprite: spriteFor(state, mascot), mascot, childName, emit, say, silence }),
    [state, mascot, childName, emit, say, silence],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCompanion(): CompanionApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('useCompanion must be used inside CompanionProvider');
  return v;
}
