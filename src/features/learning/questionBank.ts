import math from '@/data/math_100.json';
import vietnamese from '@/data/vietnamese_100.json';
import type { Question } from './types';

export const mathQuestions = math as unknown as Question[];
export const vietnameseQuestions = vietnamese as unknown as Question[];
export const allQuestions: Question[] = [...mathQuestions, ...vietnameseQuestions];
export const questionsBySkill = (skillId: string): Question[] => allQuestions.filter((q) => q.skillId === skillId);
export const questionById = (id: string): Question | undefined => allQuestions.find((q) => q.id === id);
