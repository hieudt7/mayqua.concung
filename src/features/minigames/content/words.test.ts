import { DIGRAPH_WORDS, INITIAL_WORDS, SPELL_WORDS, initialLetter, soundsAlike, spellWordsFor, wordLetters, wordsFor, type Region } from './words';
import { VI_UPPER } from '../../learning/content/viLetters';
import { hasObject } from '@/shared/lib/assets';

const REGIONS: Region[] = ['north', 'south'];

describe('word tables', () => {
  it('only reference pictures that exist in the kit', () => {
    for (const w of [...INITIAL_WORDS, ...SPELL_WORDS]) expect(hasObject(w.objectId), `${w.word} → ${w.objectId}`).toBe(true);
  });
  it('are NFC and unique per picture', () => {
    for (const w of [...INITIAL_WORDS, ...SPELL_WORDS]) expect(w.word.normalize('NFC')).toBe(w.word);
    expect(new Set(INITIAL_WORDS.map((w) => w.objectId)).size).toBe(INITIAL_WORDS.length);
    expect(new Set(SPELL_WORDS.map((w) => w.objectId)).size).toBe(SPELL_WORDS.length);
  });
  it.each(REGIONS)('INITIAL_WORDS (%s) never starts with a digraph and always with a valid Vietnamese letter', (region) => {
    const digraph = /^(ch|th|kh|nh|ng|tr|gi|ph|gh|ngh)/i;
    for (const w of wordsFor(INITIAL_WORDS, region)) {
      expect(digraph.test(w.word.normalize('NFC')), w.word).toBe(false);
      expect(VI_UPPER).toContain(initialLetter(w.word));
    }
  });
  it.each(REGIONS)('covers 19 letters (%s), each with at least one picture', (region) => {
    const letters = new Set(wordsFor(INITIAL_WORDS, region).map((w) => initialLetter(w.word)));
    expect([...letters].sort().join('')).toBe(['A', 'B', 'C', 'D', 'Đ', 'Ê', 'G', 'H', 'K', 'L', 'M', 'N', 'Ô', 'Q', 'R', 'S', 'T', 'V', 'X'].sort().join(''));
  });
  it('names the same picture differently by region, and the first letter follows the word', () => {
    const pig = (r: Region) => wordsFor(INITIAL_WORDS, r).find((w) => w.objectId === 'pig')!.word;
    expect(pig('north')).toBe('lợn');
    expect(pig('south')).toBe('heo');
    expect(initialLetter(pig('north'))).toBe('L');
    expect(initialLetter(pig('south'))).toBe('H');
    const umbrella = (r: Region) => wordsFor(INITIAL_WORDS, r).find((w) => w.objectId === 'umbrella')!.word;
    expect([umbrella('north'), umbrella('south')]).toEqual(['ô', 'dù']);
    expect(wordsFor(INITIAL_WORDS, 'south')).toHaveLength(INITIAL_WORDS.length);
  });
  it('words with a southern name are NFC and really differ from the northern one', () => {
    for (const w of INITIAL_WORDS) if (w.south) { expect(w.south.normalize('NFC')).toBe(w.south); expect(w.south).not.toBe(w.word); }
  });
  it.each(REGIONS)('spelling words (%s): real Vietnamese letters, and the digraph words start with a digraph', (region) => {
    for (const w of spellWordsFor(region)) {
      expect(hasObject(w.objectId), w.word).toBe(true);
      for (const l of wordLetters(w.word)) expect(VI_UPPER, w.word).toContain(l);
    }
    // the games only ask for words that spell with plain A–Z keys; every digraph word does
    for (const w of DIGRAPH_WORDS) for (const l of wordLetters(w.word)) expect(l, w.word).toMatch(/^[A-Z]$/);
    for (const w of DIGRAPH_WORDS) expect(/^(ch|th|kh|nh|tr)/.test(w.word), w.word).toBe(true);
    expect(new Set(spellWordsFor(region).map((w) => w.objectId)).size).toBe(spellWordsFor(region).length);
    expect(spellWordsFor(region).some((w) => w.word.startsWith('kh'))).toBe(true);
    expect(spellWordsFor(region).some((w) => w.word.startsWith('ch'))).toBe(true);
    expect(spellWordsFor(region).some((w) => w.objectId === 'pig')).toBe(region === 'south');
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
