import { describe, expect, it } from 'vitest';
import data from './data/poemsVi.json';
import { anyPlayable, findPoems, pickPoem, playable, rhymeFor, speakable, wantsRhyme, type PoemEntry } from './poems';

const entries = data.entries as unknown as PoemEntry[];
const rhymes = data.entries.filter((e) => e.type === 'đồng dao');
const poems = data.entries.filter((e) => e.type === 'thơ');

describe('poemsVi dataset', () => {
  it('has 27 folk rhymes and 12 authored poems with unique ids', () => {
    expect(rhymes).toHaveLength(27);
    expect(poems).toHaveLength(12);
    const ids = data.entries.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('stores the full text only for folk rhymes', () => {
    for (const e of rhymes) {
      expect(Array.isArray(e.text) && e.text.length >= 4, e.id).toBe(true);
      expect(e.rights.kind, e.id).toBe('dân gian');
      expect(e.textVerified, e.id).toBeTruthy();
    }
    for (const e of poems) {
      expect(e.text, `${e.id}: authored poems must not carry their text`).toBeNull();
      expect(e.textStored, e.id).toBe(false);
      expect(e.author, e.id).toBeTruthy();
      expect(e.rights.kind, e.id).toBe('tác phẩm có tác giả');
      expect(e.descriptionOwnWords?.length, e.id).toBeGreaterThan(0);
    }
  });

  it('records that the user says permission was obtained, without a licence reference yet', () => {
    expect(data.licenseRef).toBeNull();
    for (const e of data.entries) {
      expect(e.rights.permission.statedBy, e.id).toBe('người dùng');
      expect(e.rights.permission.licenseRef, e.id).toBeNull();
    }
  });

  it('indexes the book activities and the 17 short stories in its own words, without story text', () => {
    expect(data.activities).toHaveLength(8);
    expect(data.shortStories).toHaveLength(17);
    const ids = data.shortStories.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of data.shortStories) {
      expect(s.textStored, s.id).toBe(false);
      expect(s.summaryOwnWords.length, s.id).toBeGreaterThan(40);
      expect(s.credit, s.id).toBeTruthy();
      expect(s.status, s.id).toBe('chưa duyệt');
    }
    for (const a of data.activities) expect(a.descriptionOwnWords.length, a.id).toBeGreaterThan(20);
  });

  it('is unreviewed and has a source page for every entry', () => {
    for (const e of data.entries) {
      expect(e.status, e.id).toBe('chưa duyệt');
      expect(e.review, e.id).toEqual({ science: 'pending', language: 'pending' });
      expect(e.source.bookPage, e.id).toBeGreaterThan(0);
      expect(e.source.pdfPage, e.id).toBeGreaterThan(0);
    }
  });

  it('describes the three play-along games in its own words', () => {
    const games = rhymes.filter((e) => e.isGame).map((e) => e.id).sort();
    expect(games).toEqual(['dung-dang-dung-de', 'meo-duoi-chuot', 'nu-na-nu-nong']);
    for (const e of rhymes.filter((r) => r.isGame)) expect(e.playHint?.length, e.id).toBeGreaterThan(40);
  });

  it('flags the rhymes with a funeral or marriage line so they can be skipped for small children', () => {
    const by = (id: string) => rhymes.find((e) => e.id === id)!;
    expect(by('sao-sau-la-cau-sao-den').contentFlags).toContain('nhắc đám ma nhẹ');
    expect(by('lay-troi-mua-xuong').contentFlags).toContain('chuyện người lớn nhẹ');
  });
});

describe('findPoems / pickPoem', () => {
  it('finds animal rhymes when the child asks for đồng dao about animals', () => {
    const r = findPoems('con muốn nghe đồng dao về con vật');
    expect(r.kind).toBe('đồng dao');
    expect(r.matches.length).toBeGreaterThan(5);
    for (const m of r.matches) expect(speakable(m)).toBe(true);
  });

  it('matches a rhyme by its title', () => {
    expect(findPoems('đọc bài nu na nu nống').matches[0].id).toBe('nu-na-nu-nong');
  });

  it('cannot read authored poems yet and says so', () => {
    const r = findPoems('bé muốn nghe thơ về hoa');
    expect(r.kind).toBe('thơ');
    expect(r.unavailableKind).toBe(true);
    expect(r.matches.every((m) => m.type === 'đồng dao')).toBe(true);
  });

  it('has no ca dao yet', () => {
    expect(findPoems('đọc ca dao cho con nghe').unavailableKind).toBe(true);
  });

  it('never returns an entry without text', () => {
    for (const q of ['thơ', 'đồng dao', 'hoa', 'mây', 'cầu vồng', '']) {
      const p = pickPoem(q, () => 0);
      expect(p === null || speakable(p.entry), q).toBe(true);
    }
    expect(entries.length).toBe(39);
  });
});

describe('rhymes in the app', () => {
  const reviewed = (e: PoemEntry): PoemEntry => ({ ...e, status: 'đã duyệt' });

  it('hears a request for a rhyme from the accented words only', () => {
    expect(wantsRhyme('con muốn nghe đồng dao')).toBe(true);
    expect(wantsRhyme('Đọc thơ cho con nghe')).toBe(true);
    expect(wantsRhyme('đọc ca dao đi mẹ')).toBe(true);
    expect(wantsRhyme('đọc vè con vật')).toBe(true);
    // the same letters without accents mean a rabbit or a worker
    expect(wantsRhyme('con muốn xem thỏ')).toBe(false);
    expect(wantsRhyme('chú thợ xây nhà')).toBe(false);
    expect(wantsRhyme('xin chào')).toBe(false);
  });

  it('offers only calm rhymes (no content flag) with text', () => {
    const all = playable(entries, true);
    expect(all.length).toBeGreaterThan(15);
    for (const e of all) {
      expect(e.contentFlags, e.id).toEqual([]);
      expect(speakable(e), e.id).toBe(true);
    }
    expect(all.map((e) => e.id)).not.toContain('sao-sau-la-cau-sao-den');
    expect(all.map((e) => e.id)).not.toContain('lay-troi-mua-xuong');
  });

  it('reads nothing unreviewed in a production build, and does read it once reviewed', () => {
    expect(playable(entries, false)).toEqual([]);
    expect(anyPlayable(entries.map(reviewed))).toBe(true);
    const r = rhymeFor('đọc đồng dao về con vật', 'Bi', () => 0, entries);
    expect(r?.rhyme).toBeTruthy(); // development default: unreviewed entries allowed
    const prod = rhymeFor('đọc đồng dao', 'Bi', () => 0, playable(entries, false));
    expect(prod).toEqual({ rhyme: null, note: expect.stringContaining('đang học thêm') });
    const live = rhymeFor('đọc đồng dao', 'Bi', () => 0, playable(entries.map(reviewed), false));
    expect(live?.rhyme?.entry.status).toBe('đã duyệt');
  });

  it('builds the intro with the child name and the lines of the rhyme', () => {
    const r = rhymeFor('đọc bài nu na nu nống', 'Bi', () => 0, playable(entries, true))!;
    expect(r.rhyme!.entry.id).toBe('nu-na-nu-nong');
    expect(r.rhyme!.intro).toContain('Bi');
    expect(r.rhyme!.intro).toContain('Nu na nu nống');
    expect(r.rhyme!.lines).toEqual(rhymes.find((e) => e.id === 'nu-na-nu-nong')!.text);
    expect(r.rhyme!.hint?.length).toBeGreaterThan(40); // it is a game, so the way to play is shown
  });

  it('says kindly that it has no poem or ca dao yet and reads a rhyme instead', () => {
    const tho = rhymeFor('đọc thơ về hoa', 'Bi', () => 0, playable(entries, true))!;
    expect(tho.rhyme!.intro).toContain('chưa có bài thơ');
    expect(tho.rhyme!.entry.type).toBe('đồng dao');
    const cd = rhymeFor('đọc ca dao', 'Bi', () => 0, playable(entries, true))!;
    expect(cd.rhyme!.intro).toContain('chưa có bài ca dao');
  });

  it('ignores ordinary chat so the other replies still work', () => {
    expect(rhymeFor('xin chào', 'Bi')).toBeNull();
    expect(rhymeFor('con thích nu na', 'Bi')).toBeNull(); // no verb of listening, partial title
    expect(rhymeFor('con nghe mẹ kể chuyện', 'Bi', () => 0, playable(entries, true))).toBeNull(); // a verb of listening alone is not enough
    expect(rhymeFor('nghe thằng Cuội', 'Bi', () => 0, playable(entries, true))?.rhyme?.entry.id).toBe('thang-cuoi'); // a two-word title with a verb is a request
    expect(rhymeFor('hát nu na nu nống', 'Bi', () => 0, playable(entries, true))?.rhyme?.entry.id).toBe('nu-na-nu-nong');
    expect(rhymeFor('con muốn chơi', 'Bi')).toBeNull();
  });
});
