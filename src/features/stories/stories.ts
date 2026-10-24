import { normalize } from '@/features/companion/chat';
import data from './data/storiesVi.json';

/**
 * Picks a fairy tale for "kể truyện cổ tích (về ...)". Pure local matching on the child's words (no LLM, nothing leaves
 * the device). Like the rhymes: only calm entries (no content flag) are offered to children, and only reviewed ones in a
 * production build; an unreviewed story is playable in development or when VITE_ALLOW_UNREVIEWED_STORIES=1 is set.
 */
export interface StoryEntry {
  id: string;
  title: string;
  type: string;
  text: string[];
  themes: string[];
  contentFlags: string[];
  status: string;
}
export interface Story {
  entry: StoryEntry;
  /** What the mascot says before telling the story. */
  intro: string;
  paragraphs: string[];
}

/** Topics offered as buttons when the mascot asks what the child would like to hear; `query` is matched like spoken words. */
export const STORY_TOPICS: { emoji: string; label: string; query: string }[] = [
  { emoji: '🐰', label: 'Con vật', query: 'con vật' },
  { emoji: '🌙', label: 'Mặt trăng', query: 'trăng' },
  { emoji: '🌳', label: 'Cây cối', query: 'cây' },
  { emoji: '🍉', label: 'Trái cây', query: 'trái cây' },
  { emoji: '🎍', label: 'Ngày Tết', query: 'tết' },
  { emoji: '🌧️', label: 'Trời mưa', query: 'mưa' },
];

const STOP = new Set('con be muon nghe doc cho ve truyen chuyen co tich ke thich minh toi gi nao nhe a oi xin hay mot cau di ma'.split(' '));
/** "kể chuyện", "đọc truyện", "cổ tích"; plain "nói chuyện" or "chuyện cười" (a joke) are not story requests. */
const ASKS_FOR_STORY = /(cổ tích|(?<!\p{L})(kể|đọc|nghe)\s+(một\s+|cho\s+\p{L}+\s+)?(truyện|chuyện)|(?<!\p{L})truyện(?!\p{L}))/iu;
const JOKE = /cười/iu;

export const allowUnreviewed = () => import.meta.env.DEV || import.meta.env.VITE_ALLOW_UNREVIEWED_STORIES === '1';
export const wantsStory = (text: string) => !JOKE.test(text) && ASKS_FOR_STORY.test(text.normalize('NFC'));
const topicWords = (text: string) => [...new Set(normalize(text).split(' ').filter((w) => w && !STOP.has(w)))];
/** True when the child named something to hear about ("kể truyện về con thỏ"), not just asked for a story. */
export const namesTopic = (text: string) => topicWords(text).length > 0;

/** Stories the app may tell a child right now. */
export function playable(entries: StoryEntry[] = data.entries as StoryEntry[], allow: boolean = allowUnreviewed()): StoryEntry[] {
  return entries.filter((e) => e.text.length > 0 && e.contentFlags.length === 0 && (allow || e.status === 'đã duyệt'));
}
export const anyPlayableStory = (entries?: StoryEntry[]) => playable(entries).length > 0;
/** Topic buttons that lead to at least one story. */
export const availableTopics = (entries?: StoryEntry[]) => STORY_TOPICS.filter((t) => findStories(t.query, entries).length > 0);

/** Stories whose title or themes contain the child's words, best match first; empty when none does. */
export function findStories(text: string, entries: StoryEntry[] = playable()): StoryEntry[] {
  const q = normalize(text);
  const words = topicWords(text);
  const score = (e: StoryEntry) => {
    const title = normalize(e.title);
    const themes = normalize(e.themes.join(' '));
    let n = q.includes(title) ? 10 : 0;
    for (const w of words) n += (title.includes(` ${w} `) ? 3 : 0) + (themes.includes(` ${w} `) ? 1 : 0);
    return n;
  };
  return entries
    .map((e) => ({ e, n: score(e) }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)
    .map((x) => x.e);
}

/**
 * What the mascot does with the child's answer. `story: null`: nothing can be told yet, and `note` says so kindly.
 * With a matching story the best one is told; with no match (or no topic) the mascot says so and picks one.
 */
export function storyFor(text: string, name: string, pick: (n: number) => number = (n) => Math.floor(Math.random() * n), entries: StoryEntry[] = playable()): { story: Story | null; note: string | null } {
  if (!entries.length) return { story: null, note: 'Mình đang học thêm truyện cổ tích mới, bé chờ mình nhé!' };
  const matches = findStories(text, entries);
  const entry = matches[0] ?? entries[pick(entries.length)];
  const intro = matches.length
    ? `Mình có truyện “${entry.title}” cho ${name} nghe nhé!`
    : namesTopic(text)
      ? `Mình chưa có truyện về chuyện đó. Mình kể truyện “${entry.title}” cho ${name} nghe nhé!`
      : `Mình kể truyện “${entry.title}” cho ${name} nghe nhé!`;
  return { story: { entry, intro, paragraphs: entry.text }, note: null };
}
