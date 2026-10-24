import { describe, expect, it } from 'vitest';
import { intentFor, noSpeechLine, normalize, replyFor } from './chat';

describe('home chat', () => {
  it('strips accents and matches whole words only', () => {
    expect(normalize('Đói quá!')).toBe(' doi qua ');
    expect(intentFor('xin chào')).toBe('greet');
    expect(intentFor('thích')).toBe('fallback'); // "thich" contains "hi" but is not the word "hi"
  });
  it('maps common phrases to the right intent', () => {
    expect(intentFor('Bạn tên gì vậy')).toBe('name');
    expect(intentFor('con buồn ngủ')).toBe('sleepy');
    expect(intentFor('con buồn quá')).toBe('sad');
    expect(intentFor('hát đi')).toBe('sing');
    expect(intentFor('con muốn học bài')).toBe('learn');
    expect(intentFor('mình chơi đi')).toBe('games');
    expect(intentFor('tạm biệt nhé')).toBe('bye');
    expect(intentFor('blah blah')).toBe('fallback');
  });
  it('fills in the name', () => {
    expect(replyFor('yêu bạn', 'Bi', () => 0)).toContain('Bi');
    expect(replyFor('xin chào', 'Bi')).not.toContain('{name}');
    expect(noSpeechLine('Bi')).not.toContain('{name}');
  });
});
