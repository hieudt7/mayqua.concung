import type { Question, Subject } from '../types';
import type { ChildLearning } from './progress';
import { SESSION_LENGTH } from './rewardRules';

/**
 * 5-question session: 2 review + 2 practice + 1 challenge, adapted to per-skill mastery.
 * `skillId` narrows to one skill; omit it for the recommended mix across the subject.
 * `rand` is injectable for deterministic tests.
 */
export function planSession(input: { questions: Question[]; subject: Subject; skillId?: string; learning: ChildLearning; rand?: () => number; length?: number }): Question[] {
  const { learning, subject, skillId } = input;
  const length = input.length ?? SESSION_LENGTH;
  const rand = input.rand ?? Math.random;
  const pool = input.questions.filter((q) => q.subject === subject && (!skillId || q.skillId === skillId));
  if (pool.length === 0) return [];

  const mastery = (q: Question) => learning.skills[q.skillId]?.mastery ?? 0;
  const stat = (q: Question) => learning.questions[q.id];
  const jitter = () => rand() * 0.001;
  const chosen: Question[] = [];
  const take = (cands: Question[], n: number) => {
    for (const q of cands) {
      if (chosen.length >= length || n <= 0) break;
      if (!chosen.includes(q)) {
        chosen.push(q);
        n--;
      }
    }
  };

  const unseen = pool.filter((q) => !stat(q));
  // Review: seen questions that were not first-try last time, then the longest-ago seen.
  const review = pool
    .filter((q) => stat(q))
    .sort((a, b) => Number(stat(a)!.lastFirstTry) - Number(stat(b)!.lastFirstTry) || stat(a)!.lastSeenAt.localeCompare(stat(b)!.lastSeenAt));
  take(review, 2);
  // Practice: unseen from the weakest skills, easiest difficulty first.
  const practice = [...unseen].sort((a, b) => mastery(a) - mastery(b) || a.difficulty - b.difficulty || jitter());
  take(practice, 2);
  // Challenge: highest difficulty among strongest skills.
  const challenge = [...unseen].sort((a, b) => b.difficulty - a.difficulty || mastery(b) - mastery(a) || jitter());
  take(challenge, 1);
  // Top up: anything unseen, then least-recently seen.
  take(practice, length);
  take(review, length);
  take([...pool].sort(() => rand() - 0.5), length);

  // Order: review first (warm-up), practice, challenge last.
  const rank = (q: Question) => (stat(q) ? 0 : q.difficulty === 3 ? 2 : 1);
  return chosen.slice(0, length).sort((a, b) => rank(a) - rank(b));
}
