export interface SkillProgress {
  attempts: number;
  firstTryCorrect: number;
  /** Exponential moving average in [0,1]: first-try = 1, correct after help = 0.5, skipped = 0. */
  mastery: number;
}
export interface QuestionStat {
  seen: number;
  lastFirstTry: boolean;
  lastSeenAt: string;
  rewardedAt?: string;
}
export interface ChildLearning {
  skills: Record<string, SkillProgress>;
  questions: Record<string, QuestionStat>;
  daily: { date: string; earned: number; sessionBonuses: number; /** coins from mini games today */ miniEarned?: number };
  completedSessions: number;
}

export const emptyLearning = (date: string): ChildLearning => ({ skills: {}, questions: {}, daily: { date, earned: 0, sessionBonuses: 0 }, completedSessions: 0 });

export function applyOutcome(p: ChildLearning, input: { skillId: string; questionId: string; outcome: 'first-try' | 'with-help' | 'skipped'; at: string; rewarded: boolean }): ChildLearning {
  const prev = p.skills[input.skillId] ?? { attempts: 0, firstTryCorrect: 0, mastery: 0 };
  const score = input.outcome === 'first-try' ? 1 : input.outcome === 'with-help' ? 0.5 : 0;
  const mastery = prev.attempts === 0 ? score : prev.mastery * 0.8 + score * 0.2;
  const q = p.questions[input.questionId];
  return {
    ...p,
    skills: { ...p.skills, [input.skillId]: { attempts: prev.attempts + 1, firstTryCorrect: prev.firstTryCorrect + (input.outcome === 'first-try' ? 1 : 0), mastery } },
    questions: {
      ...p.questions,
      [input.questionId]: { seen: (q?.seen ?? 0) + 1, lastFirstTry: input.outcome === 'first-try', lastSeenAt: input.at, rewardedAt: input.rewarded ? input.at : q?.rewardedAt },
    },
  };
}
