import { MATH_SKILLS, VI_SKILLS, type SkillDef, type Subject } from './types';

/** URL segment ↔ subject. Routes follow the plan: /learning/math and /learning/alphabet. */
export const SUBJECT_ROUTES: Record<string, { subject: Subject; title: string; skills: SkillDef[]; bg: 'math' | 'alphabet' }> = {
  math: { subject: 'math', title: 'Học số', skills: MATH_SKILLS, bg: 'math' },
  alphabet: { subject: 'vietnamese', title: 'Học chữ', skills: VI_SKILLS, bg: 'alphabet' },
};
export const routeFor = (subject: Subject) => (subject === 'math' ? 'math' : 'alphabet');
