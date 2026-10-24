/** Single-syllable Vietnamese words that have a picture in the CraftPix kits. onset + rhyme === word (NFC). */
export interface Syllable {
  word: string;
  onset: string;
  rhyme: string;
  objectId: string;
}
export const SYLLABLES: Syllable[] = [
  { word: 'bò', onset: 'b', rhyme: 'ò', objectId: 'cow' },
  { word: 'mèo', onset: 'm', rhyme: 'èo', objectId: 'cat' },
  { word: 'vịt', onset: 'v', rhyme: 'ịt', objectId: 'duck' },
  { word: 'heo', onset: 'h', rhyme: 'eo', objectId: 'pig' },
  { word: 'thỏ', onset: 'th', rhyme: 'ỏ', objectId: 'rabbit' },
  { word: 'khỉ', onset: 'kh', rhyme: 'ỉ', objectId: 'monkey' },
  { word: 'chó', onset: 'ch', rhyme: 'ó', objectId: 'dog' },
  { word: 'voi', onset: 'v', rhyme: 'oi', objectId: 'elephant' },
  { word: 'hoa', onset: 'h', rhyme: 'oa', objectId: 'flower' },
  { word: 'xe', onset: 'x', rhyme: 'e', objectId: 'car' },
  { word: 'sao', onset: 's', rhyme: 'ao', objectId: 'star' },
  { word: 'nho', onset: 'nh', rhyme: 'o', objectId: 'grape' },
];
export const ONSET_POOL = ['b', 'm', 'v', 'h', 'th', 'kh', 'ch', 'x', 's', 'nh', 'c', 'l', 'n', 't', 'g', 'd'];
export const RHYME_POOL = ['ò', 'èo', 'ịt', 'eo', 'ỏ', 'ỉ', 'ó', 'oi', 'oa', 'e', 'ao', 'o', 'a', 'ây', 'ưa', 'ôi'];
