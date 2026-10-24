import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// by default a line is over at once; a test can hold one back
const speak = vi.fn((_text: string, opts?: { onEnd?: () => void }) => opts?.onEnd?.());
const stt = vi.hoisted(() => ({ heard: 'đọc đồng dao về con vật' }));

vi.mock('@/features/companion/components/Mascot', () => ({ Mascot: () => null }));
vi.mock('@/features/companion/weather', () => ({ currentSky: async () => null }));
vi.mock('@/features/companion/audio/TextToSpeech', () => ({
  speak: (...args: [string, { onEnd?: () => void }?]) => speak(...args),
  warmSpeech: vi.fn(),
  stopSpeaking: vi.fn(),
  voiceFor: () => 'test',
  ttsSupported: () => false,
  DEFAULT_VOICES: { bunny: 'a', cat: 'b' },
}));
vi.mock('@/features/companion/audio/SpeechToText', () => ({
  sttSupported: () => true,
  startListening: (cb: { onResult: (t: string) => void; onEnd: () => void }) => {
    setTimeout(() => {
      cb.onResult(stt.heard);
      cb.onEnd();
    }, 0);
    return { stop: () => undefined };
  },
}));

import HomePage from './HomePage';
import { CompanionProvider } from '@/features/companion/CompanionProvider';
import { useProfileStore } from '@/features/onboarding/profileStore';

const mount = () =>
  render(
    <MemoryRouter>
      <CompanionProvider>
        <HomePage />
      </CompanionProvider>
    </MemoryRouter>,
  );

beforeEach(() => {
  speak.mockReset();
  speak.mockImplementation((_t, opts) => opts?.onEnd?.());
  stt.heard = 'đọc đồng dao về con vật';
  useProfileStore.setState({
    children: [{ id: 'c1', displayName: 'Bi', activeMascot: 'bunny', ownedMascots: ['bunny'], createdAt: '2026-01-01' }],
    activeChildId: 'c1',
    settings: { soundOn: true, micEnabled: true, aiEnabled: false, weatherOn: false },
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

const spoken = () => speak.mock.calls.map((c) => String(c[0]));

describe('HomePage rhymes', () => {
  it('reads a rhyme with the narrator voice, not the mascot voice', async () => {
    useProfileStore.setState({ settings: { soundOn: true, micEnabled: true, aiEnabled: false, weatherOn: false, narratorVoice: 'Thiền Tâm Đức' } });
    mount();
    fireEvent.click(screen.getByRole('button', { name: /Nghe đồng dao/ }));
    await screen.findByText(/Mình đọc bài/);
    const call = speak.mock.calls.find((c) => String(c[0]).includes('Mình đọc bài'))!;
    expect((call[1] as { voice: string }).voice).toBe('Thiền Tâm Đức');
  });

  it('falls back to the default narrator when the parent chose none', async () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: /Nghe đồng dao/ }));
    await screen.findByText(/Mình đọc bài/);
    const call = speak.mock.calls.find((c) => String(c[0]).includes('Mình đọc bài'))!;
    expect((call[1] as { voice: string }).voice).toBe('Mỹ Duyên');
  });

  it('reads a rhyme and shows its words when the child presses "Nghe đồng dao"', async () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: /Nghe đồng dao/ }));
    const bubble = await screen.findByText(/Mình đọc bài/);
    expect(bubble.textContent).toContain('Bi'); // uses the child's name
    expect(spoken().some((t) => t.includes('Mình đọc bài') && t.includes('.'))).toBe(true);
  });

  it('first says it is fetching the book, and reads the rhyme once that line is over', async () => {
    let fetchingDone: (() => void) | undefined;
    speak.mockImplementation((t, opts) => (t.includes('lấy sách') ? void (fetchingDone = opts?.onEnd) : opts?.onEnd?.()));
    mount();
    fireEvent.click(screen.getByRole('button', { name: /Nghe đồng dao/ }));
    await screen.findByText(/lấy sách đồng dao/);
    expect(spoken().some((t) => t.includes('Mình đọc bài'))).toBe(false);
    act(() => fetchingDone?.());
    await screen.findByText(/Mình đọc bài/);
    expect(spoken().filter((t) => t.includes('lấy sách') || t.includes('Mình đọc bài')).length).toBe(2);
  });

  it('reads a rhyme when the child asks by voice, instead of the scripted chat reply', async () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: /Nói chuyện với mình/ }));
    await waitFor(() => expect(screen.getByText(/Mình đọc bài/)).toBeTruthy());
  });

  it('still answers ordinary words with the scripted chat', async () => {
    stt.heard = 'xin chào';
    mount();
    fireEvent.click(screen.getByRole('button', { name: /Nói chuyện với mình/ }));
    await waitFor(() => expect(screen.getAllByRole('status').length).toBeGreaterThan(0));
    expect(screen.queryByText(/Mình đọc bài/)).toBeNull();
  });

  it('shows no rhyme button in a production build while no rhyme is reviewed', () => {
    vi.stubEnv('DEV', false);
    mount();
    expect(screen.queryByRole('button', { name: /Nghe đồng dao/ })).toBeNull();
  });
});

describe('HomePage fairy tales', () => {
  it('asks what story the child likes, then tells the one for the topic they pick, in the narrator voice', async () => {
    useProfileStore.setState({ settings: { soundOn: true, micEnabled: false, aiEnabled: false, weatherOn: false, narratorVoice: 'Thiền Tâm Đức' } });
    mount();
    fireEvent.click(screen.getByRole('button', { name: /Nghe truyện cổ tích/ }));
    expect(spoken().some((t) => t.includes('thích nghe truyện về gì'))).toBe(true);
    fireEvent.click(await screen.findByRole('button', { name: /Mặt trăng/ }));
    await screen.findByText(/Chú Cuội cung trăng/);
    const call = speak.mock.calls.find((c) => String(c[0]).includes('Mình có truyện “Chú Cuội cung trăng”'))!;
    expect((call[1] as { voice: string }).voice).toBe('Thiền Tâm Đức');
    expect(String(call[0])).toContain('cung trăng'); // the whole story follows the intro
    expect(spoken().some((t) => t.includes('lấy sách truyện'))).toBe(true);
    expect(screen.queryByRole('group', { name: /thích nghe truyện/ })).toBeNull(); // the buttons are gone once a story is chosen
  });

  it('listens after asking when the microphone is on, and picks the story from the answer', async () => {
    stt.heard = 'con thỏ';
    mount();
    fireEvent.click(screen.getByRole('button', { name: /Nghe truyện cổ tích/ }));
    await screen.findByText(/Thỏ và Rùa/);
    expect(spoken().some((t) => t.includes('Mình có truyện “Thỏ và Rùa”'))).toBe(true);
  });

  it('tells a story at once when the child already names one by voice', async () => {
    stt.heard = 'kể truyện về cây tre';
    mount();
    fireEvent.click(screen.getByRole('button', { name: /Nói chuyện với mình/ }));
    await screen.findByText(/Cây tre trăm đốt/);
    expect(spoken().some((t) => t.includes('thích nghe truyện về gì'))).toBe(false);
  });

  it('asks first when the child only says "kể truyện"', async () => {
    stt.heard = 'kể truyện cổ tích';
    useProfileStore.setState({ settings: { soundOn: true, micEnabled: true, aiEnabled: false, weatherOn: false } });
    mount();
    fireEvent.click(screen.getByRole('button', { name: /Nói chuyện với mình/ }));
    await waitFor(() => expect(spoken().some((t) => t.includes('thích nghe truyện về gì'))).toBe(true));
  });

  it('still shows the story button in a production build, because the stories are reviewed', () => {
    vi.stubEnv('DEV', false);
    mount();
    expect(screen.getByRole('button', { name: /Nghe truyện cổ tích/ })).toBeTruthy();
  });
});
