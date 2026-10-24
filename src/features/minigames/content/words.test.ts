import { INITIAL_WORDS, SPELL_WORDS, initialLetter, soundsAlike, wordLetters } from './words';
import { VI_UPPER } from '../../learning/content/viLetters';
import { hasObject } from '@/shared/lib/assets';

describe('word tables', () => {
  it('only reference pictures that exist in the kit', () => {
    for (const w of [...INITIAL_WORDS, ...SPELL_WORDS]) expect(hasObject(w.objectId), `${w.word} → ${w.objectId}`).toBe(true);
  });
  it('are NFC and unique per picture', () => {
    for (const w of [...INITIAL_WORDS, ...SPELL_WORDS]) expect(w.word.normalize('NFC')).toBe(w.word);
    expect(new Set(INITIAL_WORDS.map((w) => w.objectId)).size).toBe(INITIAL_WORDS.length);
    expect(new Set(SPELL_WORDS.map((w) => w.objectId)).size).toBe(SPELL_WORDS.length);
  });
  it('INITIAL_WORDS never starts with a digraph and always with a valid Vietnamese letter', () => {
    const digraph = /^(ch|th|kh|nh|ng|tr|gi|ph|gh|ngh)/i;
    for (const w of INITIAL_WORDS) {
      expect(digraph.test(w.word.normalize('NFC')), w.word).toBe(false);
      expect(VI_UPPER).toContain(initialLetter(w.word));
    }
  });
  it('covers 19 letters, each with at least one picture', () => {
    const letters = new Set(INITIAL_WORDS.map((w) => initialLetter(w.word)));
    expect([...letters].sort().join('')).toBe(['A', 'B', 'C', 'D', 'Đ', 'Ê', 'G', 'H', 'K', 'L', 'M', 'N', 'Ô', 'Q', 'R', 'S', 'T', 'V', 'X'].sort().join(''));
  });
  it('SPELL_WORDS are tone-free and spell only keyboard letters', () => {
    for (const w of SPELL_WORDS) {
      expect(/[̣̀́̃̉]/.test(w.word.normalize('NFD')), w.word).toBe(false);
      for (const l of wordLetters(w.word)) expect(VI_UPPER).toContain(l);
    }
  });
});

describe('helpers', () => {
  it('initialLetter strips tones but keeps letter marks', () => {
    expect(initialLetter('ếch')).toBe('Ê');
    expect(initialLetter('đào')).toBe('Đ');
    expect(initialLetter('ốc sên')).toBe('Ô');
    expect(initialLetter('mèo')).toBe('M');
    expect(initialLetter('ô')).toBe('Ô');
  });
  it('wordLetters splits into capitals', () => {
    expect(wordLetters('dưa')).toEqual(['D', 'Ư', 'A']);
    expect(wordLetters('chim')).toEqual(['C', 'H', 'I', 'M']);
    expect(wordLetters('rô-bốt')).toEqual(['R', 'Ô', 'B', 'Ô', 'T']);
  });
  it('sound-alike groups', () => {
    expect(soundsAlike('C', 'K')).toBe(true);
    expect(soundsAlike('O', 'Ô')).toBe(true);
    expect(soundsAlike('B', 'M')).toBe(false);
  });
});
