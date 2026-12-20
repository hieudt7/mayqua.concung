import type { Region } from '@/shared/types';

export type Subject = 'math' | 'vietnamese';

export type GameType =
  | 'COUNT_OBJECTS'
  | 'SELECT_ANSWER'
  | 'MATCH_PAIRS'
  | 'COMPARE_GROUPS'
  | 'SEQUENCE'
  | 'VISUAL_ARITHMETIC'
  | 'FIND_DIFFERENT'
  | 'TRACE_LETTER'
  | 'BUILD_SYLLABLE'
  | 'MISSING_LETTER'
  | 'EQUATION'
  | 'EQUATION_FILL';

/** A thing drawn on screen: kit glyph/number/picture, or plain text. */
export type Stimulus =
  | { kind: 'letter'; value: string }
  | { kind: 'lower'; value: string }
  | { kind: 'number'; value: number }
  | { kind: 'object'; value: string }
  | { kind: 'group'; objectId: string; count: number }
  | { kind: 'text'; value: string };

export type EquationToken = number | '+' | '-' | '=' | 'x' | 'y';

export interface Option {
  id: string;
  item: Stimulus;
}

export interface Payloads {
  COUNT_OBJECTS: { objectId: string; count: number; options: number[] };
  SELECT_ANSWER: { stimulus?: Stimulus; options: Option[] };
  MATCH_PAIRS: { pairs: { id: string; left: Stimulus; right: Stimulus }[] };
  COMPARE_GROUPS: { objectId: string; left: number; right: number; ask: 'more' | 'less' };
  SEQUENCE:
    | { mode: 'order'; numbers: number[]; direction: 'asc' | 'desc' }
    | { mode: 'fill'; series: (number | null)[]; options: number[] };
  VISUAL_ARITHMETIC: { op: '+' | '-'; a: number; b: number; objectId: string; options: number[] };
  FIND_DIFFERENT: { base: string; odd: string; tiles: number; oddIndex: number };
  TRACE_LETTER: { letter: string };
  BUILD_SYLLABLE: { objectId: string; target: string; onsets: string[]; rhymes: string[] };
  MISSING_LETTER: { objectId: string; word: string; missingIndex: number; options: string[] };
  /** A sum written in numerals, read left to right, with one 'x' to find (anywhere, result included). */
  EQUATION: { tokens: EquationToken[]; options: number[] };
  /** Two unknowns, x and y: the child puts numbers from the list into the two boxes (any pair that makes the sum true counts). */
  EQUATION_FILL: { tokens: EquationToken[]; options: number[] };
}

export interface Answers {
  COUNT_OBJECTS: number;
  SELECT_ANSWER: string; // option id
  MATCH_PAIRS: Record<string, string>; // left id -> right id
  COMPARE_GROUPS: 'left' | 'right';
  SEQUENCE: number[] | number; // order → full sorted array; fill → the missing number
  VISUAL_ARITHMETIC: number;
  FIND_DIFFERENT: number;
  TRACE_LETTER: { minCoverage: number };
  BUILD_SYLLABLE: { onset: string; rhyme: string };
  MISSING_LETTER: string;
  EQUATION: number;
  /** One pair that works; grading checks the sum itself. */
  EQUATION_FILL: { x: number; y: number };
}

export interface QuestionBase<T extends GameType = GameType> {
  id: string;
  subject: Subject;
  type: T;
  skillId: string;
  difficulty: 1 | 2 | 3;
  /** Short on-screen text (kept minimal: the child may not read yet). */
  prompt: string;
  /** Exact text read aloud in Vietnamese. */
  voicePrompt: string;
  /** Kit assets used: "object:<id>", "number:<n>", "letter:<X>". */
  assetIds: string[];
  payload: Payloads[T];
  answer: Answers[T];
  hints: string[];
  explanation: string;
  rewardCoins: number;
  /** Set when the question only makes sense in one regional Vietnamese (e.g. spelling "lợn" vs "heo"). */
  region?: Region;
}

export type Question = { [T in GameType]: QuestionBase<T> }[GameType];

export interface SkillDef {
  id: string;
  subject: Subject;
  name: string;
  count: number;
}

export const MATH_SKILLS: SkillDef[] = [
  { id: 'math.count', subject: 'math', name: 'Đếm vật thể 1–10', count: 20 },
  { id: 'math.recognize', subject: 'math', name: 'Nghe và nhận diện số', count: 15 },
  { id: 'math.match', subject: 'math', name: 'Ghép số với số lượng', count: 15 },
  { id: 'math.compare', subject: 'math', name: 'Nhiều hơn / ít hơn', count: 15 },
  { id: 'math.missing', subject: 'math', name: 'Điền số còn thiếu', count: 10 },
  { id: 'math.add', subject: 'math', name: 'Cộng bằng hình', count: 10 },
  { id: 'math.subtract', subject: 'math', name: 'Trừ bằng hình', count: 10 },
  { id: 'math.order', subject: 'math', name: 'Sắp xếp số', count: 5 },
  { id: 'math.equation', subject: 'math', name: 'Tìm số x (hai số, đến 19)', count: 60 },
  { id: 'math.equation2x', subject: 'math', name: 'Điền hai số x và y', count: 30 },
  { id: 'math.equation3', subject: 'math', name: 'Cộng trừ ba số (đến 19)', count: 40 },
];
export const VI_SKILLS: SkillDef[] = [
  { id: 'vi.recognize', subject: 'vietnamese', name: 'Nhận diện chữ cái', count: 25 },
  { id: 'vi.listen', subject: 'vietnamese', name: 'Nghe và chọn chữ', count: 20 },
  { id: 'vi.case', subject: 'vietnamese', name: 'Ghép chữ hoa – chữ thường', count: 15 },
  { id: 'vi.different', subject: 'vietnamese', name: 'Tìm chữ khác biệt', count: 10 },
  { id: 'vi.trace', subject: 'vietnamese', name: 'Tô nét chữ', count: 15 },
  { id: 'vi.syllable', subject: 'vietnamese', name: 'Ghép tiếng đơn giản', count: 10 },
  { id: 'vi.missing', subject: 'vietnamese', name: 'Điền chữ còn thiếu', count: 5 },
  { id: 'vi.digraph', subject: 'vietnamese', name: 'Chữ ghép (ch, kh, th, nh…)', count: 20 },
  { id: 'vi.digraph.build', subject: 'vietnamese', name: 'Ghép tiếng có chữ ghép', count: 10 },
];
export const ALL_SKILLS = [...MATH_SKILLS, ...VI_SKILLS];
