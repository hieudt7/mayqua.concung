import type { Question } from '../types';

export type Response =
  | { type: 'COUNT_OBJECTS'; value: number }
  | { type: 'SELECT_ANSWER'; value: string }
  | { type: 'MATCH_PAIRS'; value: Record<string, string> }
  | { type: 'COMPARE_GROUPS'; value: 'left' | 'right' }
  | { type: 'SEQUENCE'; value: number[] | number }
  | { type: 'VISUAL_ARITHMETIC'; value: number }
  | { type: 'FIND_DIFFERENT'; value: number }
  | { type: 'TRACE_LETTER'; value: { coverage: number } }
  | { type: 'BUILD_SYLLABLE'; value: { onset: string; rhyme: string } }
  | { type: 'MISSING_LETTER'; value: string };

const sameArray = (a: number[], b: number[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Deterministic grading. AI is never involved in grading or rewards. */
export function validateAnswer(q: Question, r: Response): boolean {
  if (q.type !== r.type) return false;
  switch (q.type) {
    case 'COUNT_OBJECTS':
    case 'VISUAL_ARITHMETIC':
    case 'FIND_DIFFERENT':
    case 'SELECT_ANSWER':
    case 'COMPARE_GROUPS':
    case 'MISSING_LETTER':
      return q.answer === (r as { value: unknown }).value;
    case 'SEQUENCE': {
      const v = (r as { value: number[] | number }).value;
      return Array.isArray(q.answer) ? Array.isArray(v) && sameArray(q.answer, v) : q.answer === v;
    }
    case 'MATCH_PAIRS': {
      const v = (r as { value: Record<string, string> }).value;
      const keys = Object.keys(q.answer);
      return keys.length === Object.keys(v).length && keys.every((k) => v[k] === q.answer[k]);
    }
    case 'TRACE_LETTER':
      return (r as { value: { coverage: number } }).value.coverage >= q.answer.minCoverage;
    case 'BUILD_SYLLABLE': {
      const v = (r as { value: { onset: string; rhyme: string } }).value;
      return v.onset === q.answer.onset && v.rhyme === q.answer.rhyme;
    }
  }
}
