import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NarratorVoiceSelect, VoiceSelect } from './VoiceSelect';
import { useProfileStore } from '@/features/onboarding/profileStore';
import { LAB_VOICES } from '../audio/VoiceLabPage';

vi.mock('../audio/TextToSpeech', async (orig) => ({ ...(await orig<typeof import('../audio/TextToSpeech')>()), speak: vi.fn(), DEFAULT_VOICES: { bunny: 'Trúc Ly', cat: 'Thiện Minh' } }));

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ object: 'list', data: LAB_VOICES.map((v) => ({ id: v.name })) }))));
  useProfileStore.setState({ settings: { soundOn: true, micEnabled: false, aiEnabled: false, weatherOn: false } });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('VoiceSelect', () => {
  it('lists the cat voices under Miền Bắc, Miền Trung and Miền Nam with the gender', async () => {
    render(<VoiceSelect mascot="cat" name="Bi" />);
    const select = await screen.findByLabelText('Giọng của Bạn Mèo');
    const groups = [...select.querySelectorAll('optgroup')].map((g) => g.label);
    expect(groups).toEqual(['Miền Bắc', 'Miền Trung', 'Miền Nam']);
    const options = [...select.querySelectorAll('option')].map((o) => o.textContent);
    expect(options).toEqual(['Đoan Trang — Nữ', 'Thiện Minh — Nam', 'Ngọc Trân — Nữ', 'Quang Sơn — Nam', 'Trúc Ly — Nữ', 'Adam — Nam']);
    expect((select as HTMLSelectElement).value).toBe('Thiện Minh'); // the cat's default
  });

  it('stores the voice the parent picks, per mascot', async () => {
    render(<VoiceSelect mascot="cat" name="Bi" />);
    fireEvent.change(await screen.findByLabelText('Giọng của Bạn Mèo'), { target: { value: 'Quang Sơn' } });
    expect(useProfileStore.getState().settings.voices?.cat).toBe('Quang Sơn');
    expect(useProfileStore.getState().settings.voices?.bunny).toBeUndefined();
  });

  it('keeps a voice chosen earlier selectable even though it is no longer offered', async () => {
    useProfileStore.setState({ settings: { soundOn: true, micEnabled: false, aiEnabled: false, voices: { cat: 'Hải Đăng' } } });
    render(<VoiceSelect mascot="cat" name="Bi" />);
    const select = (await screen.findByLabelText('Giọng của Bạn Mèo')) as HTMLSelectElement;
    expect(select.value).toBe('Hải Đăng');
    expect(select.querySelector('option')?.textContent).toBe('Hải Đăng (đã chọn trước)');
  });

  it('says how to start the server when it cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new Error('down'))));
    render(<VoiceSelect mascot="cat" name="Bi" />);
    expect(await screen.findByText('npm run tts:vps')).toBeTruthy();
  });
});

describe('NarratorVoiceSelect', () => {
  it('offers the six reading voices, defaults to Mỹ Duyên and stores the choice', async () => {
    render(<NarratorVoiceSelect />);
    const select = (await screen.findByLabelText('Giọng đọc truyện và đồng dao')) as HTMLSelectElement;
    expect(select.value).toBe('Mỹ Duyên');
    expect([...select.querySelectorAll('option')].map((o) => o.textContent)).toEqual([
      'Ngọc Linh — Nữ', 'Thiền Tâm Đức — Nam', 'Ngọc Trân — Nữ', 'Quang Sơn — Nam', 'Mỹ Duyên — Nữ', 'Đức Trí — Nam',
    ]);
    fireEvent.change(select, { target: { value: 'Thiền Tâm Đức' } });
    expect(useProfileStore.getState().settings.narratorVoice).toBe('Thiền Tâm Đức');
  });
});
