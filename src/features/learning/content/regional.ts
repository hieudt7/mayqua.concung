import type { Region } from '@/shared/types';
import type { Question } from '../types';
import { OBJECT_NAMES, SOUTH_NAMES } from './objectNames';

export const DEFAULT_REGION: Region = 'north';
export const REGIONS: { id: Region; label: string; example: string }[] = [
  { id: 'north', label: 'Miền Bắc', example: 'con lợn, quả táo, cái ô' },
  { id: 'south', label: 'Miền Nam', example: 'con heo, trái táo, cái dù' },
];

/** North → south replacements, longest first so "quả anh đào" never loses to a shorter name. */
const NORTH_TO_SOUTH = Object.keys(SOUTH_NAMES)
  .map((id) => [OBJECT_NAMES[id], SOUTH_NAMES[id]] as const)
  .sort((a, b) => b[0].length - a[0].length);

export const toSouth = (text: string): string => NORTH_TO_SOUTH.reduce((t, [from, to]) => t.split(from).join(to), text);

/** The spoken and written parts of a question; answers, assets and payloads do not hold names. */
function localize(q: Question, region: Region): Question {
  if (region === 'north') return q;
  return { ...q, prompt: toSouth(q.prompt), voicePrompt: toSouth(q.voicePrompt), hints: q.hints.map(toSouth), explanation: toSouth(q.explanation) };
}

const cache = new WeakMap<Question[], Map<Region, Question[]>>();
/** The questions a child in this region may get: drops the ones written for the other region and uses local names in the rest. */
export function questionsForRegion(bank: Question[], region: Region = DEFAULT_REGION): Question[] {
  let byRegion = cache.get(bank);
  if (!byRegion) cache.set(bank, (byRegion = new Map()));
  let out = byRegion.get(region);
  if (!out) byRegion.set(region, (out = bank.filter((q) => !q.region || q.region === region).map((q) => localize(q, region))));
  return out;
}
