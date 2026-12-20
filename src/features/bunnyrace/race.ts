import { allQuestions } from '@/features/learning/questionBank';
import type { GameType, Question } from '@/features/learning/types';
import { DEFAULT_REGION, questionsForRegion } from '@/features/learning/content/regional';
import type { Region } from '@/shared/types';

/** One race = this many questions, one per obstacle. */
export const RACE_LENGTH = 15;

export type AgeId = '3-4' | '4-5' | '5-6';
export const AGE_BANDS: { id: AgeId; label: string; blurb: string; minDifficulty: 1 | 2 | 3; maxDifficulty: 1 | 2 | 3; color: string }[] = [
  { id: '3-4', label: '3–4 tuổi', blurb: 'Câu hỏi đơn giản, hình ảnh lớn', minDifficulty: 1, maxDifficulty: 1, color: '#ffe9a8' },
  { id: '4-5', label: '4–5 tuổi', blurb: 'Thêm nhiều đồ vật và quy luật', minDifficulty: 1, maxDifficulty: 2, color: '#ffd0e4' },
  { id: '5-6', label: '5–6 tuổi', blurb: 'Tìm số x, cộng trừ ba số, chữ ghép', minDifficulty: 2, maxDifficulty: 3, color: '#cdf0c5' },
];

/**
 * Question types that fit a pop-up in the middle of a race: one tap or a few, answered at once. Tracing, matching pairs,
 * building a syllable and ordering numbers need a long, multi-step turn, so the race leaves them out.
 */
const RACE_TYPES: GameType[] = ['COUNT_OBJECTS', 'SELECT_ANSWER', 'COMPARE_GROUPS', 'VISUAL_ARITHMETIC', 'FIND_DIFFERENT', 'MISSING_LETTER', 'SEQUENCE', 'EQUATION', 'EQUATION_FILL'];
/** Counting pictures and sums drawn as pictures are for the younger bands; 5–6 year olds get numerals only. */
const PICTURE_MATH: GameType[] = ['COUNT_OBJECTS', 'VISUAL_ARITHMETIC'];
export function fitsRace(q: Question, age: AgeId): boolean {
  const band = AGE_BANDS.find((a) => a.id === age)!;
  if (q.difficulty > band.maxDifficulty || q.difficulty < band.minDifficulty || !RACE_TYPES.includes(q.type)) return false;
  if (age === '5-6' && PICTURE_MATH.includes(q.type)) return false;
  return q.type !== 'SEQUENCE' || q.payload.mode === 'fill';
}

function shuffled<T>(list: T[], rng: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 15 different questions, math and letters taking turns (the first is math); tops up from the other subject if one runs short. */
export function pickRaceQuestions(age: AgeId, rng: () => number = Math.random, bank: Question[] = allQuestions, n: number = RACE_LENGTH, region: Region = DEFAULT_REGION): Question[] {
  const pool = questionsForRegion(bank, region).filter((q) => fitsRace(q, age));
  const math = shuffled(pool.filter((q) => q.subject === 'math'), rng);
  const letters = shuffled(pool.filter((q) => q.subject === 'vietnamese'), rng);
  const out: Question[] = [];
  while (out.length < n && (math.length || letters.length)) {
    const turn = out.length % 2 === 0 ? [math, letters] : [letters, math];
    const from = turn.find((l) => l.length)!;
    out.push(from.shift()!);
  }
  return out;
}

/** A race, one phase at a time. The page owns the clock: it sends `arrive`, `landed`, `tripped` and `goal` when the animation of that phase ends. */
export type Phase = 'ready' | 'run' | 'ask' | 'jump' | 'trip' | 'goal' | 'done';
export interface RaceState {
  questions: Question[];
  index: number;
  phase: Phase;
  mistakes: number;
  firstTry: number;
  /** The current question has already been answered wrongly. */
  missed: boolean;
}
export type RaceAction = { type: 'start' } | { type: 'arrive' } | { type: 'answer'; correct: boolean } | { type: 'landed' } | { type: 'tripped' } | { type: 'goal' };

export const startRace = (questions: Question[]): RaceState => ({ questions, index: 0, phase: 'ready', mistakes: 0, firstTry: 0, missed: false });

export function raceReducer(s: RaceState, a: RaceAction): RaceState {
  switch (a.type) {
    case 'start': return s.phase === 'ready' ? { ...s, phase: 'run' } : s;
    case 'arrive': return s.phase === 'run' ? { ...s, phase: 'ask' } : s;
    case 'answer':
      if (s.phase !== 'ask') return s;
      return a.correct
        ? { ...s, phase: 'jump', firstTry: s.firstTry + (s.missed ? 0 : 1) }
        : { ...s, phase: 'trip', mistakes: s.mistakes + 1, missed: true };
    case 'landed':
      if (s.phase !== 'jump') return s;
      return s.index + 1 < s.questions.length ? { ...s, phase: 'run', index: s.index + 1, missed: false } : { ...s, phase: 'goal' };
    // after the stumble the same question comes straight back
    case 'tripped': return s.phase === 'trip' ? { ...s, phase: 'ask' } : s;
    case 'goal': return s.phase === 'goal' ? { ...s, phase: 'done' } : s;
  }
}

/** Every child who reaches the finish line gets all three stars: the race is about having fun, not about scores. */
export const STARS = 3;
