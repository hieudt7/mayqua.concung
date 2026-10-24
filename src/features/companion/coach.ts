import type { GameType } from '@/features/learning/types';
import speech from './speech.json';
import { AN_UI, DONG_VIEN, KHICH_LE, TREU_BE } from './cheers';

/**
 * Scripted guidance read aloud by the mascot: how to play, what to do after a slip, nudges when the child is idle.
 * Written for 4–6 year olds: short sentences, always warm. Needs native-speaker review before release.
 */
type Pick = (n: number) => number;
const rnd: Pick = (n) => Math.floor(Math.random() * n);
const choose = <T,>(list: T[], pick: Pick = rnd) => list[pick(list.length)];

/** After a slip: comfort (an ủi) or motivation (động viên), 20 of each. */
export const ENCOURAGE = [...AN_UI, ...DONG_VIEN];
export const encouragement = (name: string, pick?: Pick) => choose(ENCOURAGE, pick).replaceAll('{name}', name);

/** Lead-ins for the next round: the plain ones, cheering (khích lệ) and a little teasing (trêu bé). */
export const NEXT_ROUND: string[] = [...speech.coach.nextRound, ...KHICH_LE, ...TREU_BE];
export const NEXT_QUESTION: string[] = [...speech.coach.nextQuestion, ...KHICH_LE, ...TREU_BE];
export const roundIntro = (list: string[], name: string, pick?: Pick) => choose(list, pick).replaceAll('{name}', name);

export interface GameCoach {
  /** Spoken once after the prompt the first time the game is opened. */
  how: string;
  /** Spoken after a mistake, in turn. */
  tips: string[];
}

export const GAME_COACH: Record<string, GameCoach> = speech.coach.games;

export const QUESTION_HOW = speech.coach.questionHow as Record<GameType, string>;
