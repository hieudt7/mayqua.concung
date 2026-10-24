// Plain module (no path aliases) so scripts/generate-questions.ts can import it directly.
export type ViMark = 'breve' | 'circumflex' | 'horn' | 'stroke';
export interface ViLetter {
  upper: string;
  lower: string;
  /** How the letter name is read aloud to a child (Vietnamese letter names). */
  spoken: string;
  /** Base glyph available in the CraftPix kit (A–Z). */
  base: string;
  mark: ViMark | null;
}

export const VI_LETTERS: ViLetter[] = [
  { upper: 'A', lower: 'a', spoken: 'a', base: 'A', mark: null },
  { upper: 'Ă', lower: 'ă', spoken: 'á', base: 'A', mark: 'breve' },
  { upper: 'Â', lower: 'â', spoken: 'ớ', base: 'A', mark: 'circumflex' },
  { upper: 'B', lower: 'b', spoken: 'bê', base: 'B', mark: null },
  { upper: 'C', lower: 'c', spoken: 'xê', base: 'C', mark: null },
  { upper: 'D', lower: 'd', spoken: 'dê', base: 'D', mark: null },
  { upper: 'Đ', lower: 'đ', spoken: 'đê', base: 'D', mark: 'stroke' },
  { upper: 'E', lower: 'e', spoken: 'e', base: 'E', mark: null },
  { upper: 'Ê', lower: 'ê', spoken: 'ê', base: 'E', mark: 'circumflex' },
  { upper: 'G', lower: 'g', spoken: 'giê', base: 'G', mark: null },
  { upper: 'H', lower: 'h', spoken: 'hát', base: 'H', mark: null },
  { upper: 'I', lower: 'i', spoken: 'i', base: 'I', mark: null },
  { upper: 'K', lower: 'k', spoken: 'ca', base: 'K', mark: null },
  { upper: 'L', lower: 'l', spoken: 'e-lờ', base: 'L', mark: null },
  { upper: 'M', lower: 'm', spoken: 'em-mờ', base: 'M', mark: null },
  { upper: 'N', lower: 'n', spoken: 'en-nờ', base: 'N', mark: null },
  { upper: 'O', lower: 'o', spoken: 'o', base: 'O', mark: null },
  { upper: 'Ô', lower: 'ô', spoken: 'ô', base: 'O', mark: 'circumflex' },
  { upper: 'Ơ', lower: 'ơ', spoken: 'ơ', base: 'O', mark: 'horn' },
  { upper: 'P', lower: 'p', spoken: 'pê', base: 'P', mark: null },
  { upper: 'Q', lower: 'q', spoken: 'quy', base: 'Q', mark: null },
  { upper: 'R', lower: 'r', spoken: 'e-rờ', base: 'R', mark: null },
  { upper: 'S', lower: 's', spoken: 'ét-xì', base: 'S', mark: null },
  { upper: 'T', lower: 't', spoken: 'tê', base: 'T', mark: null },
  { upper: 'U', lower: 'u', spoken: 'u', base: 'U', mark: null },
  { upper: 'Ư', lower: 'ư', spoken: 'ư', base: 'U', mark: 'horn' },
  { upper: 'V', lower: 'v', spoken: 'vê', base: 'V', mark: null },
  { upper: 'X', lower: 'x', spoken: 'ích-xì', base: 'X', mark: null },
  { upper: 'Y', lower: 'y', spoken: 'i dài', base: 'Y', mark: null },
];

export const VI_UPPER = VI_LETTERS.map((l) => l.upper);
export const viLetter = (upper: string): ViLetter => {
  const l = VI_LETTERS.find((x) => x.upper === upper);
  if (!l) throw new Error(`Not a Vietnamese capital letter: ${upper}`);
  return l;
};

/** Letters a 4–6 year old commonly confuses; used for FIND_DIFFERENT. */
export const CONFUSABLE: [string, string][] = [
  ['O', 'Ô'], ['O', 'Ơ'], ['A', 'Ă'], ['A', 'Â'], ['U', 'Ư'], ['D', 'Đ'], ['E', 'Ê'], ['N', 'M'], ['U', 'V'], ['H', 'N'],
];
