import { describe, expect, it } from 'vitest';
import data from './data/storiesVi.json';
import { availableTopics, findStories, namesTopic, playable, storyFor, wantsStory, type StoryEntry } from './stories';

const all = data.entries as StoryEntry[];
const first = (n: number) => (void n, 0);

describe('story data', () => {
  it('has only calm stories whose sentences fit one TTS request, each with a recorded approval', () => {
    for (const e of all) {
      expect(e.contentFlags, e.id).toEqual([]);
      expect(e.status, e.id).toBe('đã duyệt');
      expect((e as StoryEntry & { review: unknown }).review, e.id).toMatchObject({ language: 'approved', science: 'approved' });
      for (const sentence of e.text.flatMap((p) => p.split(/(?<=[.!?…])\s+/))) expect(sentence.length, e.id).toBeLessThan(250);
    }
  });
  it('offers reviewed stories in a production build, but not an unreviewed one', () => {
    expect(playable(all, false)).toHaveLength(all.length);
    expect(playable([{ ...all[0], status: 'chưa duyệt' }], false)).toEqual([]);
    expect(playable([{ ...all[0], status: 'chưa duyệt' }], true)).toHaveLength(1);
  });
  it('leaves out a story with a content flag', () => {
    expect(playable([{ ...all[0], contentFlags: ['bạo lực'] }], true)).toEqual([]);
  });
});

describe('wantsStory', () => {
  it.each(['kể truyện cổ tích đi', 'mình muốn nghe truyện', 'kể chuyện về con thỏ', 'đọc truyện cho bé', 'cổ tích'])('yes: %s', (t) => expect(wantsStory(t)).toBe(true));
  it.each(['nói chuyện với mình', 'kể chuyện cười đi', 'xin chào', 'đọc đồng dao'])('no: %s', (t) => expect(wantsStory(t)).toBe(false));
});

describe('picking a story', () => {
  it('knows whether the child named a topic', () => {
    expect(namesTopic('kể truyện cổ tích')).toBe(false);
    expect(namesTopic('kể truyện về con thỏ')).toBe(true);
  });
  it('finds the story for a topic or a title', () => {
    expect(findStories('con thỏ', all)[0].id).toBe('tho-va-rua');
    expect(findStories('mặt trăng', all)[0].id).toBe('chu-cuoi-cung-trang');
    expect(findStories('truyện bánh chưng', all)[0].id).toBe('banh-chung-banh-giay');
    expect(findStories('trời mưa', all)[0].id).toBe('coc-kien-troi');
  });
  it('tells the matching story and says its title', () => {
    const r = storyFor('con thỏ', 'Bi', first, all);
    expect(r.story?.entry.id).toBe('tho-va-rua');
    expect(r.story?.intro).toBe('Mình có truyện “Thỏ và Rùa” cho Bi nghe nhé!');
  });
  it('says so kindly when it has no story on that topic, then picks one', () => {
    const r = storyFor('khủng long', 'Bi', first, all);
    expect(r.story?.intro).toMatch(/chưa có truyện về chuyện đó/);
    expect(r.story?.paragraphs.length).toBeGreaterThan(0);
  });
  it('picks any story for an open request', () => {
    const r = storyFor('', 'Bi', first, all);
    expect(r.story?.intro).toBe(`Mình kể truyện “${all[0].title}” cho Bi nghe nhé!`);
  });
  it('answers kindly when there is nothing to tell', () => {
    const r = storyFor('con thỏ', 'Bi', first, []);
    expect(r.story).toBeNull();
    expect(r.note).toMatch(/học thêm truyện/);
  });
  it('offers only topic buttons that lead to a story', () => {
    expect(availableTopics(all).map((t) => t.label)).toEqual(['Con vật', 'Mặt trăng', 'Cây cối', 'Trái cây', 'Ngày Tết', 'Trời mưa']);
    expect(availableTopics([])).toEqual([]);
  });
});
