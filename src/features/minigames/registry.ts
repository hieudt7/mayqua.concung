import { lazy, type ComponentType } from 'react';
import type { Rand } from './rounds';

export type MiniId = 'match-letters' | 'find-letter' | 'build-word' | 'trace-letter' | 'missing-letter' | 'count' | 'compare' | 'add' | 'sub' | 'memory';

export interface MiniDef {
  id: MiniId;
  /** Ribbon title (rendered upper-case). */
  title: string;
  instruction: string;
  kit: 'alphabet' | 'math';
  /** Background taken from the same scene the CraftPix preview uses for this game. */
  bg: 'night' | 'beach' | 'space' | 'pier' | 'room' | 'math' | 'alphabet' | 'clouds';
  /** Kit picture shown on the hub card. */
  icon: { kind: 'object' | 'letter' | 'number'; value: string | number };
  Component: ComponentType;
}

export type { Rand };

const lz = (f: () => Promise<{ default: ComponentType }>) => lazy(f);

export const MINI_GAMES: MiniDef[] = [
  { id: 'match-letters', title: 'Nối chữ với hình', instruction: 'Nối chữ cái với hình có tên bắt đầu bằng chữ đó', kit: 'alphabet', bg: 'alphabet', icon: { kind: 'letter', value: 'B' }, Component: lz(() => import('./games/MatchLetters')) },
  { id: 'find-letter', title: 'Tìm hình', instruction: 'Tìm các hình có tên bắt đầu bằng chữ cái này', kit: 'alphabet', bg: 'night', icon: { kind: 'object', value: 'kite' }, Component: lz(() => import('./games/FindLetter')) },
  { id: 'build-word', title: 'Ghép từ', instruction: 'Chạm các chữ cái để ghép tên của hình', kit: 'alphabet', bg: 'clouds', icon: { kind: 'object', value: 'whale' }, Component: lz(() => import('./games/BuildWord')) },
  { id: 'trace-letter', title: 'Tô chữ', instruction: 'Chọn một chữ rồi tô theo nét chấm', kit: 'alphabet', bg: 'beach', icon: { kind: 'letter', value: 'A' }, Component: lz(() => import('./games/TraceMini')) },
  { id: 'missing-letter', title: 'Chữ còn thiếu', instruction: 'Nhìn hình và chọn chữ còn thiếu', kit: 'alphabet', bg: 'night', icon: { kind: 'object', value: 'orange' }, Component: lz(() => import('./games/MissingLetter')) },
  { id: 'count', title: 'Đếm đồ vật', instruction: 'Đếm số đồ vật rồi chọn số đúng', kit: 'math', bg: 'space', icon: { kind: 'object', value: 'plum' }, Component: lz(() => import('./games/CountMini')) },
  { id: 'compare', title: 'So sánh số', instruction: 'Chọn dấu lớn, bé hoặc bằng', kit: 'math', bg: 'room', icon: { kind: 'number', value: 15 }, Component: lz(() => import('./games/CompareMini')) },
  { id: 'add', title: 'Phép cộng', instruction: 'Tìm tổng của hai nhóm', kit: 'math', bg: 'pier', icon: { kind: 'object', value: 'cake-slice' }, Component: lz(() => import('./games/AddMini')) },
  { id: 'sub', title: 'Phép trừ', instruction: 'Tìm hiệu của hai nhóm', kit: 'math', bg: 'math', icon: { kind: 'object', value: 'duck' }, Component: lz(() => import('./games/SubMini')) },
  { id: 'memory', title: 'Lật thẻ', instruction: 'Lật thẻ để tìm hai hình giống nhau', kit: 'math', bg: 'space', icon: { kind: 'object', value: 'drum' }, Component: lz(() => import('./games/MemoryMini')) },
];
export const miniById = (id: string) => MINI_GAMES.find((g) => g.id === id);
