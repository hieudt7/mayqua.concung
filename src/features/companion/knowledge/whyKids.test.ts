import { describe, expect, it } from 'vitest';
import data from './whyKids.json';
import { searchWhy } from './whyKids';

describe('whyKids dataset', () => {
  it('has unique ids and complete entries', () => {
    const ids = data.entries.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const e of data.entries) {
      expect(e.question.length, e.id).toBeGreaterThan(0);
      expect(e.variants.length, e.id).toBeGreaterThanOrEqual(3);
      expect(e.answer.length, e.id).toBeGreaterThan(0);
      expect(e.sourceScan, e.id).toMatch(/^\d{4}-kcc\.jpg$/);
      expect(['all', 'older'], e.id).toContain(e.ageFit);
    }
  });
  it('keeps answers short enough to be spoken to a child', () => {
    for (const e of data.entries) expect(e.answer.length, e.id).toBeLessThanOrEqual(400);
  });
  it('is not approved yet: nothing may reach the app before review', () => {
    for (const e of data.entries) expect(e.review, e.id).toEqual({ science: 'pending', language: 'pending' });
  });
});

describe('searchWhy', () => {
  const top = (q: string) => searchWhy(q)[0]?.entry.id;
  it('finds an entry from how a child would ask', () => {
    expect(top('hỏi sao lại ngáp')).toBe('ngap');
    expect(top('tại sao con hay ngáp vậy')).toBe('ngap');
    expect(top('sao mắt không bị lạnh')).toBe('mat-khong-lanh');
    expect(top('tại sao con phải thay răng')).toBe('moc-rang-hai-lan');
    expect(top('sao đập đầu là nổi cục')).toBe('dau-sung-cuc');
  });
  it('returns nothing for unrelated or empty input', () => {
    expect(searchWhy('hôm nay trời đẹp quá')).toEqual([]);
    expect(searchWhy('')).toEqual([]);
    expect(searchWhy('vì sao')).toEqual([]);
  });
  it('skips entries for older children unless asked', () => {
    expect(searchWhy('sao có người say rượu đi xiêu vẹo')).toEqual([]);
    expect(searchWhy('sao có người say rượu đi xiêu vẹo', undefined, { includeOlder: true })[0]?.entry.id).toBe('say-ruou-xieu-veo');
  });
});

import queries from './whyKidsQueries.json';

describe('whyKidsQueries', () => {
  const ids = new Set(data.entries.map((e) => e.id));
  const mapped = queries.queries.filter((q) => q.kind === 'mapped');
  const gaps = queries.queries.filter((q) => q.kind === 'gap');

  it('points every mapped query at an existing entry and leaves gaps without one', () => {
    for (const q of mapped) expect(ids.has(q.entryId as string), q.query).toBe(true);
    for (const g of gaps) expect(g.entryId, g.query).toBeNull();
  });
  it('covers every entry with at least one query', () => {
    const covered = new Set(mapped.map((q) => q.entryId));
    for (const e of data.entries) expect(covered.has(e.id), e.id).toBe(true);
  });
  it('keeps keyword search at or above its measured baseline (about 78% top-1 on these queries)', () => {
    const hit = mapped.filter((q) => searchWhy(q.query, data.entries, { includeOlder: true })[0]?.entry.id === q.entryId).length;
    expect(hit / mapped.length).toBeGreaterThanOrEqual(0.75);
  });
  // Known weakness: bag-of-words matching can answer a gap with an unrelated entry (e.g. "em bé từ đâu ra" -> "sức lực").
  // The app must confirm the matched question with the child before answering, and never auto-answer sensitive gaps.
  it.todo('does not match sensitive gap questions to any entry');
});

import world from './whyKidsWorld.json';

describe('whyKidsWorld', () => {
  const answered = world.entries.filter((e) => e.answer);
  it('has unique ids and at least 2 phrasings each', () => {
    const ids = world.entries.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const e of world.entries) expect(e.variants.length, e.id).toBeGreaterThanOrEqual(2);
  });
  it('never has an answer without a checked source, and keeps it unreviewed and short for ages 3-5', () => {
    for (const e of world.entries) {
      if (!e.answer) {
        expect(e.status, e.id).toBe('chưa có đáp án');
        continue;
      }
      expect(e.status, e.id).toBe('chưa duyệt');
      expect(e.sourceChecked.length, e.id).toBeGreaterThan(0);
      expect(e.credit, e.id).toBeTruthy();
      expect(e.review, e.id).toEqual({ science: 'pending', language: 'pending' });
      expect(e.answer.length, e.id).toBeLessThanOrEqual(220);
    }
    expect(answered.length).toBeGreaterThan(0);
  });
  it('does not reuse an id from the book dataset', () => {
    const book = new Set(data.entries.map((e) => e.id));
    for (const e of world.entries) expect(book.has(e.id), e.id).toBe(false);
  });
});
