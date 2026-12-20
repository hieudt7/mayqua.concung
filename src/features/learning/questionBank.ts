import math from '@/data/math_100.json';
import vietnamese from '@/data/vietnamese_100.json';
import mathExtra from '@/data/math_extra.json';
import vietnameseExtra from '@/data/vietnamese_extra.json';
import type { Question } from './types';

/** The first 100 + 100 questions. */
export const mathQuestions = math as unknown as Question[];
export const vietnameseQuestions = vietnamese as unknown as Question[];
/** Harder questions for 5–6 year olds: sums with an unknown x (numerals only, up to 19) and letter pairs (ch, kh, th…). */
export const extraMathQuestions = mathExtra as unknown as Question[];
export const extraVietnameseQuestions = vietnameseExtra as unknown as Question[];
export const allQuestions: Question[] = [...mathQuestions, ...extraMathQuestions, ...vietnameseQuestions, ...extraVietnameseQuestions];
export const questionsBySkill = (skillId: string): Question[] => allQuestions.filter((q) => q.skillId === skillId);
export const questionById = (id: string): Question | undefined => allQuestions.find((q) => q.id === id);
