import type { Question } from '../types';
import { validateAnswer, type Response } from './AnswerValidator';

export const MAX_ATTEMPTS = 3;

export interface QuestionResult {
  questionId: string;
  skillId: string;
  attempts: number;
  outcome: 'first-try' | 'with-help' | 'skipped';
}
export interface SessionState {
  id: string;
  questions: Question[];
  index: number;
  attempts: number;
  /** pending → answering; wrong → show hint and let the child retry; right/revealed → show feedback, then advance. */
  phase: 'answering' | 'wrong' | 'right' | 'revealed' | 'done';
  hintLevel: number;
  results: QuestionResult[];
}

export const startSession = (id: string, questions: Question[]): SessionState => ({
  id,
  questions,
  index: 0,
  attempts: 0,
  phase: questions.length ? 'answering' : 'done',
  hintLevel: 0,
  results: [],
});

export const currentQuestion = (s: SessionState): Question | null => (s.phase === 'done' ? null : (s.questions[s.index] ?? null));

/** Wrong answers never cost coins. After MAX_ATTEMPTS the explanation is revealed and the child moves on. */
export function submit(s: SessionState, response: Response): SessionState {
  const q = currentQuestion(s);
  if (!q || (s.phase !== 'answering' && s.phase !== 'wrong')) return s;
  const attempts = s.attempts + 1;
  if (validateAnswer(q, response)) {
    return { ...s, attempts, phase: 'right', results: [...s.results, { questionId: q.id, skillId: q.skillId, attempts, outcome: attempts === 1 ? 'first-try' : 'with-help' }] };
  }
  if (attempts >= MAX_ATTEMPTS) {
    return { ...s, attempts, phase: 'revealed', results: [...s.results, { questionId: q.id, skillId: q.skillId, attempts, outcome: 'skipped' }] };
  }
  return { ...s, attempts, phase: 'wrong', hintLevel: Math.min(s.hintLevel + 1, q.hints.length) };
}

export const retry = (s: SessionState): SessionState => (s.phase === 'wrong' ? { ...s, phase: 'answering' } : s);

export function next(s: SessionState): SessionState {
  if (s.phase !== 'right' && s.phase !== 'revealed') return s;
  const index = s.index + 1;
  return index >= s.questions.length ? { ...s, index, phase: 'done', attempts: 0, hintLevel: 0 } : { ...s, index, phase: 'answering', attempts: 0, hintLevel: 0 };
}

export const completedAll = (s: SessionState) => s.phase === 'done' && s.results.length === s.questions.length && s.questions.length > 0;
