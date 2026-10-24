import type { MascotEvent } from './animation/MascotStateMachine';
import speech from './speech.json';
import { AN_UI, CHUC_MUNG, DONG_VIEN, TREU_BE } from './cheers';

/** Scripted lines. No LLM is called for common events. {name} is replaced with the child's display name. */
const EVENTS = speech.events as Partial<Record<MascotEvent, string[]>>;
const LINES: Partial<Record<MascotEvent, string[]>> = {
  ...EVENTS,
  // congratulations three times in four, a playful tease the rest
  ANSWER_CORRECT: [...CHUC_MUNG, ...CHUC_MUNG, ...CHUC_MUNG, ...TREU_BE],
  ANSWER_WRONG: [...AN_UI, ...DONG_VIEN],
};

export function lineFor(event: MascotEvent, name: string, pick: (n: number) => number = (n) => Math.floor(Math.random() * n)): string | null {
  const list = LINES[event];
  if (!list?.length) return null;
  return list[pick(list.length)].replaceAll('{name}', name);
}

export const nameForSpeech = (displayName: string, hint?: string) => (hint?.trim() ? hint.trim() : displayName);
