import { normalize } from '../chat';
import data from './whyKids.json';

/**
 * Local lookup of "vì sao" questions. Pure text matching on the device: nothing the child says leaves it.
 * Not wired into the app yet; the dataset is still unreviewed (see whyKids.json).
 */
export interface WhyEntry {
  id: string;
  question: string;
  variants: string[];
  answer: string;
  /** 'older' entries suit bigger children and are skipped unless asked for. */
  ageFit: string;
}
export interface WhyMatch {
  entry: WhyEntry;
  score: number;
}

/** Words that appear in almost every question ("vì sao", "tại sao", "là gì"...) and say nothing about the topic. */
const STOP = new Set(
  'vi sao tai lai la gi the nao con be minh toi ban oi a ha nhi vay de lam cua co khong sao ma thi cu hay duoc bi nguoi ta hoi noi cho biet giai thich ra bi moi cung ma da roi khi nay do day kia co the can phai duoc nhu'.split(' '),
);

const tokens = (s: string) => normalize(s).split(' ').filter((w) => w && !STOP.has(w));

/** Fraction of the child's content words found in the candidate (0..1), lightly rewarding a tight candidate. */
function scoreOf(query: string[], candidate: string): number {
  const c = new Set(tokens(candidate));
  if (!query.length || !c.size) return 0;
  const hit = query.filter((w) => c.has(w)).length;
  // one shared word is not enough once the child said several: "sao máu màu đỏ" must not land on "môi có màu đỏ"
  if (query.length >= 2 && hit < 2) return 0;
  const coverage = hit / query.length;
  const dice = (2 * hit) / (query.length + c.size);
  return 0.8 * coverage + 0.2 * dice;
}

export function searchWhy(text: string, entries: WhyEntry[] = data.entries, opts: { min?: number; limit?: number; includeOlder?: boolean } = {}): WhyMatch[] {
  const q = tokens(text);
  const { min = 0.6, limit = 3, includeOlder = false } = opts;
  return entries
    .filter((e) => includeOlder || e.ageFit === 'all')
    .map((entry) => ({ entry, score: Math.max(...[entry.question, ...entry.variants].map((t) => scoreOf(q, t))) }))
    .filter((m) => m.score >= min)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
