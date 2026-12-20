import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import VoiceLabPage, { LAB_TEXT, LAB_VOICES } from './VoiceLabPage';

const plays = vi.fn();

beforeEach(() => {
  plays.mockClear();
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
  vi.stubGlobal(
    'Audio',
    class {
      onended: (() => void) | null = null;
      onerror: (() => void) | null = null;
      play() {
        plays();
        setTimeout(() => this.onended?.(), 0);
        return Promise.resolve();
      }
      pause() {}
    },
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('VoiceLabPage', () => {
  it('lists every voice of the server, and the 11 story voices are the ones played in turn', () => {
    render(<VoiceLabPage />);
    expect(LAB_VOICES).toHaveLength(25);
    expect(LAB_VOICES.filter((v) => v.story)).toHaveLength(11);
    expect(screen.getAllByRole('button', { name: /^🔊 Nghe / })).toHaveLength(25);
  });

  it('asks the TTS server for the chosen voice with the text in the box, then plays it', async () => {
    const fetchMock = vi.fn(async () => new Response(new Blob(['x']), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    render(<VoiceLabPage />);
    fireEvent.click(screen.getByRole('button', { name: '🔊 Nghe Thiện Minh' }));
    await waitFor(() => expect(plays).toHaveBeenCalled());
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/tts/v1/audio/speech');
    expect(JSON.parse(String(init.body))).toMatchObject({ input: LAB_TEXT, voice: 'Thiện Minh', response_format: 'wav' });
  });

  it('says how to start the server when it cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new Error('down'))));
    render(<VoiceLabPage />);
    fireEvent.click(screen.getByRole('button', { name: '🔊 Nghe Trúc Ly' }));
    expect((await screen.findByRole('alert')).textContent).toContain('npm run tts');
  });

  it('refuses an empty or too long text', () => {
    render(<VoiceLabPage />);
    fireEvent.change(screen.getByLabelText('Câu cần đọc'), { target: { value: 'a'.repeat(301) } });
    expect((screen.getByRole('button', { name: '🔊 Nghe Thiện Minh' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Câu cần đọc'), { target: { value: '  ' } });
    expect((screen.getByRole('button', { name: '🔊 Nghe Thiện Minh' }) as HTMLButtonElement).disabled).toBe(true);
  });
});
