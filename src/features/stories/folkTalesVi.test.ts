import { describe, expect, it } from 'vitest';
import data from './data/folkTalesVi.json';

const CATEGORIES = ['cổ tích thần kỳ', 'truyền thuyết', 'sự tích', 'truyện loài vật', 'ngụ ngôn', 'truyện sinh hoạt', 'truyện thông minh', 'giai thoại', 'truyện cười', 'truyện các dân tộc'];
const HEAVY = ['chết chóc', 'bạo lực', 'tàn nhẫn', 'đáng sợ'];

describe('folkTalesVi dataset', () => {
  const { entries } = data;

  it('has 104 stories with unique ids and titles', () => {
    expect(entries).toHaveLength(104);
    expect(new Set(entries.map((e) => e.id)).size).toBe(entries.length);
    expect(new Set(entries.map((e) => e.title)).size).toBe(entries.length);
  });

  it('is complete, in bounds and not approved yet', () => {
    for (const e of entries) {
      expect(CATEGORIES, e.id).toContain(e.category);
      expect(e.summary.length, e.id).toBeLessThanOrEqual(450);
      expect(e.beats, e.id).toHaveLength(5);
      for (const b of e.beats) expect(b.length, e.id).toBeLessThanOrEqual(80);
      expect(e.characters.length, e.id).toBeGreaterThan(0);
      expect(e.moral.length, e.id).toBeGreaterThan(0);
      expect(e.sourceChecked.length, e.id).toBeGreaterThan(0);
      expect(e.status, e.id).toBe('chưa duyệt');
      expect(e.review, e.id).toEqual({ science: 'pending', language: 'pending' });
    }
  });

  it('keeps age and the 3-5 recommendation consistent with the content flags', () => {
    for (const e of entries) {
      const heavy = e.contentFlags.some((f) => HEAVY.includes(f));
      if (e.ageFit === '3-5') expect(heavy, `${e.id}: 3-5 with heavy flags`).toBe(false);
      expect(e.useFor3to5, e.id).toBe(e.ageFit === '3-5' ? 'yes' : e.ageFit === '5-7' ? 'adapt' : 'no');
      if (e.useFor3to5 === 'adapt') expect(e.kidAdaptHint.length, e.id).toBeGreaterThan(0);
    }
  });

  it('does not carry quoted passages from sources into the summaries', () => {
    const quoted = /["“”«»]([^"“”«»]+)["“”«»]/g;
    for (const e of entries) {
      for (const text of [e.summary, e.moral, ...e.beats]) {
        for (const m of text.matchAll(quoted)) expect(m[1].trim().split(/\s+/).length, `${e.id}: "${m[1]}"`).toBeLessThanOrEqual(5);
      }
    }
  });

  it('names a dân tộc for every ethnic story unless the source did not say', () => {
    const ethnic = entries.filter((e) => e.category === 'truyện các dân tộc');
    expect(ethnic).toHaveLength(20);
    expect(ethnic.filter((e) => !e.region).length).toBeLessThanOrEqual(2);
    expect(new Set(ethnic.map((e) => e.region).filter(Boolean)).size).toBeGreaterThanOrEqual(8);
  });
});

describe('folkTalesVi content audit', () => {
  const { entries } = data;
  const textOf = (e: (typeof entries)[number]) => [e.summary, ...e.beats, e.moral, e.kidAdaptHint, e.ageReason, e.note ?? '', String(e.variants ?? '')].join(' || ').toLowerCase();

  it('has no explicit sexual wording', () => {
    const sexual = /(tình dục|làm tình|giao hợp|khỏa thân|hiếp dâm|cưỡng bức|động phòng)/;
    for (const e of entries) expect(sexual.test(textOf(e)), e.id).toBe(false);
  });

  it('flags gore wording and never offers such a story to 3-5 year olds as is', () => {
    const gore = /(mổ bụng|moi ruột|xé xác|nuốt chửng|xác chết)/;
    for (const e of entries) {
      if (!gore.test(textOf(e))) continue;
      expect(e.contentFlags, e.id).toContain('máu me');
      expect(e.useFor3to5, e.id).not.toBe('yes');
    }
  });

  it('flags suicide, live burial and adult themes mentioned in the text', () => {
    const rules: [RegExp, string][] = [
      [/tự tử|tự vẫn/, 'tự tử'],
      [/chôn sống/, 'chôn sống'],
      [/ngoại tình/, 'chuyện người lớn'],
      [/bệnh hủi|vua hủi/, 'từ kỳ thị'],
    ];
    for (const e of entries) for (const [rx, flag] of rules) if (rx.test(textOf(e))) expect(e.contentFlags, `${e.id}: ${flag}`).toContain(flag);
  });

  it('records how the audit was done and what it cannot see', () => {
    expect(data.contentAudit.method.length).toBeGreaterThan(0);
    expect(data.contentAudit.limits).toContain('KHÔNG quét văn bản truyện gốc');
  });
});

describe('folkTalesVi recommendations', () => {
  const { entries } = data;
  it('gives every story a recommendation with a reason when it is not simply kept', () => {
    for (const e of entries) {
      expect(['keep', 'keep-older', 'rewrite', 'exclude', 'verify'], e.id).toContain(e.recommendation);
      if (e.recommendation !== 'keep') expect(e.recommendationReason.length, e.id).toBeGreaterThan(0);
    }
  });
  it('only suggests excluding stories that are already 7+ and not for 3-5', () => {
    const excluded = entries.filter((e) => e.recommendation === 'exclude');
    expect(excluded).toHaveLength(12);
    for (const e of excluded) {
      expect(e.ageFit, e.id).toBe('7+');
      expect(e.useFor3to5, e.id).toBe('no');
    }
  });
  it('does not delete anything: all stories stay in the file until a reviewer decides', () => {
    expect(entries).toHaveLength(104);
  });
});
