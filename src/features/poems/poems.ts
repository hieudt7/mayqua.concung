import { normalize } from '@/features/companion/chat';
import data from './data/poemsVi.json';

/**
 * Picks a rhyme for "con muốn nghe đồng dao / thơ / ca dao (về ...)". Pure local matching, nothing leaves the device.
 * Only entries with stored text can be read aloud (authored poems have none yet), only calm ones (no content flag) are
 * offered to children, and only reviewed ones in a production build: an unreviewed entry is playable in development
 * or when VITE_ALLOW_UNREVIEWED_POEMS=1 is set.
 */
export type PoemKind = 'đồng dao' | 'thơ' | 'ca dao';
export interface PoemEntry {
  id: string;
  title: string;
  type: string;
  text: string[] | null;
  themes: string[];
  isGame: boolean;
  contentFlags: string[];
  status: string;
  playHint?: string;
}
export interface PoemRequest {
  kind: PoemKind | null;
  /** True when the child asked for a kind we cannot read yet (poems under copyright, ca dao). */
  unavailableKind: boolean;
  matches: PoemEntry[];
}
export interface Rhyme {
  entry: PoemEntry & { text: string[] };
  /** What the mascot says before reading. */
  intro: string;
  lines: string[];
  /** How to play along, shown (not spoken) for the rhymes that are games. */
  hint?: string;
}

const KIND_WORDS: [PoemKind, string][] = [
  ['đồng dao', ' dong dao '],
  ['ca dao', ' ca dao '],
  ['thơ', ' tho '],
];
const STOP = new Set('con be muon nghe doc cho ve bai hay xin nao di ma kể ke gi nhe a oi dong dao tho ca'.split(' '));
/** Looks at the accented text: without accents "thơ" (poem), "thợ" (worker) and "thỏ" (rabbit) are all "tho". */
const ASKS_FOR_RHYME = /(đồng dao|ca dao|(?<!\p{L})thơ(?!\p{L})|(?<!\p{L})vè(?!\p{L}))/iu;

export const allowUnreviewed = () => import.meta.env.DEV || import.meta.env.VITE_ALLOW_UNREVIEWED_POEMS === '1';
export const speakable = (e: PoemEntry): e is PoemEntry & { text: string[] } => Array.isArray(e.text) && e.text.length > 0;
export const wantsRhyme = (text: string) => ASKS_FOR_RHYME.test(text.normalize('NFC'));
const ASKS_TO_HEAR = /(?<!\p{L})(đọc|nghe|hát)(?!\p{L})/iu;
/** "đọc bài Nu na nu nống": a rhyme named with a verb of listening, even without the word "đồng dao". One-word titles are ignored so ordinary chat is not caught. */
export function namesRhyme(text: string, entries: PoemEntry[] = playable()): boolean {
  if (!ASKS_TO_HEAR.test(text.normalize('NFC'))) return false;
  const q = normalize(text);
  return entries.some((e) => normalize(e.title).trim().split(' ').length >= 2 && q.includes(normalize(e.title)));
}

/** Entries the app may read to a child right now. */
export function playable(entries: PoemEntry[] = data.entries as unknown as PoemEntry[], allow: boolean = allowUnreviewed()): PoemEntry[] {
  return entries.filter((e) => speakable(e) && e.contentFlags.length === 0 && (allow || e.status === 'đã duyệt'));
}

export function findPoems(text: string, entries: PoemEntry[] = playable()): PoemRequest {
  const q = normalize(text);
  const kind = KIND_WORDS.find(([, w]) => q.includes(w))?.[0] ?? null;
  const words = q.split(' ').filter((w) => w && !STOP.has(w));
  const unavailableKind = kind !== null && !entries.some((e) => e.type === kind && speakable(e));
  const pool = entries.filter((e) => speakable(e) && (kind === null || unavailableKind || e.type === kind));
  // a title named in the request wins; otherwise rank by how many of the child's words appear in the title and themes
  const score = (e: PoemEntry) => {
    const title = normalize(e.title);
    const themes = normalize(e.themes.join(' '));
    let n = q.includes(title) ? 10 : 0;
    for (const w of new Set(words)) n += (title.includes(` ${w} `) ? 3 : 0) + (themes.includes(` ${w} `) ? 1 : 0);
    return n;
  };
  const themed = words.length
    ? pool
        .map((e) => ({ e, n: score(e) }))
        .filter((x) => x.n > 0)
        .sort((a, b) => b.n - a.n)
        .map((x) => x.e)
    : [];
  return { kind, unavailableKind, matches: themed.length ? themed : pool };
}

/** One rhyme to read: the best match unless `pick` chooses another. Returns null when nothing can be read. */
export function pickPoem(text: string, pick: (n: number) => number = (n) => Math.floor(Math.random() * n), entries?: PoemEntry[]): { entry: PoemEntry & { text: string[] }; request: PoemRequest } | null {
  const request = findPoems(text, entries);
  const list = request.matches.filter(speakable);
  if (!list.length) return null;
  // when the child named a title or a theme the first match is the answer; for an open request vary the rhyme
  const entry = list[request.matches === list && !normalize(text).trim() ? pick(list.length) : pick(Math.min(list.length, 3))] as PoemEntry & { text: string[] };
  return { entry, request };
}

/**
 * What the mascot does for a rhyme request. `null`: the child did not ask for a rhyme. `rhyme: null`: they did, but
 * nothing may be read yet, and `note` says so kindly.
 */
export function rhymeFor(text: string, name: string, pick?: (n: number) => number, entries: PoemEntry[] = playable()): { rhyme: Rhyme | null; note: string | null } | null {
  if (!wantsRhyme(text) && !namesRhyme(text, entries)) return null;
  const picked = pickPoem(text, pick, entries);
  if (!picked) return { rhyme: null, note: 'Mình đang học thêm bài đồng dao mới, bé chờ mình nhé!' };
  const { entry, request } = picked;
  const sorry = request.unavailableKind ? `Mình chưa có ${request.kind === 'ca dao' ? 'bài ca dao' : 'bài thơ'} nào để đọc, mình đọc đồng dao cho ${name} nghe nhé! ` : '';
  return {
    rhyme: { entry, intro: `${sorry}Mình đọc bài “${entry.title}” cho ${name} nghe nhé!`, lines: entry.text, hint: entry.isGame ? entry.playHint : undefined },
    note: null,
  };
}

/** Rhymes to offer from a button, without needing the microphone. Empty means: show no button. */
export function anyPlayable(entries?: PoemEntry[]): boolean {
  return playable(entries).length > 0;
}
