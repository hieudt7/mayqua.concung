import { useCallback, useRef, useState } from 'react';
import { useCompanion } from '@/features/companion/CompanionProvider';
import { encouragement } from '@/features/companion/coach';
import { selectActiveChild, useProfileStore } from '@/features/onboarding/profileStore';
import { recordMiniGameRound } from '@/features/learning/services/learningService';
import { celebrateAt, centerOf, confettiRain, flyCoins } from '@/shared/fx/fx';
import { mulberry32, type Rand } from '../rounds';

const newId = () => globalThis.crypto?.randomUUID?.() ?? `r-${Date.now()}-${Math.random().toString(16).slice(2)}`;
const freshRand = () => mulberry32((Math.random() * 2 ** 31) | 0);

export interface MiniGame<R> {
  round: R;
  /** Changes for every new round and every restart: use it as a React key so the game's local state resets. */
  key: string;
  mistakes: number;
  done: boolean;
  /** Coins paid for the finished round. */
  reward: number;
  mistake: () => void;
  /** Mark the round won. `anchor` is where the burst/coins start (defaults to the upper-middle of the screen). */
  win: (anchor?: Element | null) => void;
  next: () => void;
  restart: () => void;
}

/** Round lifecycle shared by all mini games: new round, restart, mistakes, win → reward (server-style rules). */
export function useMiniGame<R>(gameId: string, make: (rand: Rand, prev?: R) => R): MiniGame<R> {
  const child = useProfileStore(selectActiveChild)!;
  const { emit, say, childName } = useCompanion();
  const [s, setS] = useState(() => ({ round: make(freshRand()), id: newId(), attempt: 0, mistakes: 0, done: false, reward: 0 }));
  const live = useRef(s);
  live.current = s;
  // Development only: browser tests read the current round to solve it.
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__mini = { gameId, round: s.round, mistakes: s.mistakes, done: s.done };

  const mistake = useCallback(() => {
    if (live.current.done) return;
    const n = live.current.mistakes + 1;
    setS((c) => (c.done ? c : { ...c, mistakes: n }));
    live.current = { ...live.current, mistakes: n };
    say(encouragement(childName), 'ANSWER_WRONG');
  }, [say, childName]);

  const win = useCallback(
    (anchor?: Element | null) => {
      const cur = live.current;
      if (cur.done) return;
      live.current = { ...cur, done: true };
      const r = recordMiniGameRound({ childId: child.id, gameId, roundId: cur.id, mistakes: cur.mistakes });
      setS((c) => ({ ...c, done: true, reward: r.coins }));
      emit('ANSWER_CORRECT');
      const at = anchor?.isConnected ? centerOf(anchor) : { x: window.innerWidth / 2, y: window.innerHeight * 0.4 };
      celebrateAt(at.x, at.y);
      flyCoins(at.x, at.y, r.coins);
      if (cur.mistakes === 0) confettiRain();
    },
    [child.id, gameId, emit],
  );

  const next = useCallback(() => setS((c) => ({ round: make(freshRand(), c.round), id: newId(), attempt: 0, mistakes: 0, done: false, reward: 0 })), [make]);
  // Same round, same id: replaying can never pay twice.
  const restart = useCallback(() => setS((c) => ({ ...c, attempt: c.attempt + 1, mistakes: 0, done: false })), []);

  return { round: s.round, key: `${s.id}:${s.attempt}`, mistakes: s.mistakes, done: s.done, reward: s.reward, mistake, win, next, restart };
}
