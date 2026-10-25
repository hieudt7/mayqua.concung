import { useProfileStore } from '@/features/onboarding/profileStore';
import type { MascotId } from '@/shared/lib/assets';
/**
 * TTS adapter. MVP uses the browser speechSynthesis (vi-VN) because no pre-generated audio exists yet.
 * Swap `speak` for a player of pre-generated audio files without touching callers.
 */
export interface SpeakOptions {
  onStart?: () => void;
  onEnd?: () => void;
  rate?: number;
}

export const ttsSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';

let viVoice: SpeechSynthesisVoice | null | undefined;
function pickVoice(): SpeechSynthesisVoice | null {
  if (viVoice !== undefined && viVoice) return viVoice;
  const voices = window.speechSynthesis.getVoices();
  viVoice = voices.find((v) => v.lang.toLowerCase().startsWith('vi')) ?? null;
  return viVoice;
}

/** Voice per mascot for the local VieNeu server (preset names from tools/tts). */
export const DEFAULT_VOICES: Record<MascotId, string> = { bunny: 'Trúc Ly', cat: 'Thiện Minh', shiba: 'Thiện Minh', squishy: 'Trúc Ly' };
/** Chosen in Parent → Cài đặt (stored in settings.voices); falls back to the defaults. */
export const voiceFor = (mascot: MascotId) => useProfileStore.getState().settings.voices?.[mascot] ?? DEFAULT_VOICES[mascot];

let current: HTMLAudioElement | null = null;
let serverDown = false;
let token = 0;

function browserSpeak(text: string, opts: SpeakOptions) {
  if (!ttsSupported()) return opts.onEnd?.();
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'vi-VN';
  const v = pickVoice();
  if (v) u.voice = v;
  u.rate = opts.rate ?? 0.9;
  u.pitch = 1.15;
  u.onstart = () => opts.onStart?.();
  u.onend = () => opts.onEnd?.();
  u.onerror = () => opts.onEnd?.();
  synth.speak(u);
}

/** Splits long text at sentence ends into pieces of at least ~40 chars, so the first piece can start playing while the rest is still being synthesized. */
export function splitForSpeech(text: string): string[] {
  const out: string[] = [];
  for (const part of text.trim().split(/(?<=[.!?…])\s+/)) {
    if (out.length && out[out.length - 1].length < 40) out[out.length - 1] += ' ' + part;
    else out.push(part);
  }
  return out;
}

const fetchWav = (text: string, voice: string) =>
  fetch('/tts/speak', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, voice }) }).then((r) => {
    if (!r.ok) throw new Error(String(r.status));
    return r.blob();
  });

/** Asks the server to synthesize (and cache) the first piece of a line now, so it plays at once when its turn comes. Errors are ignored. */
export function warmSpeech(text: string, voice: string): void {
  if (!text.trim() || serverDown) return;
  fetchWav(splitForSpeech(text)[0], voice).catch(() => undefined);
}

/**
 * Speaks Vietnamese text. Tries the local neural TTS (`/tts/speak`, dev proxy → tools/tts server) first and falls back
 * to the browser voice — which often has no Vietnamese voice installed and then mispronounces — if it is unreachable.
 * The server synthesizes on CPU, so long text is cut into sentences: the next piece is requested as soon as the previous
 * one arrives (the server handles one at a time) and each is played in order, so speech starts after the first piece
 * instead of after the whole text. Each piece is also cached by the server on its own, so fixed lines of a rhyme are reused.
 */
export function speak(text: string, opts: SpeakOptions & { voice?: string } = {}): void {
  if (!text.trim()) return opts.onEnd?.();
  const mine = ++token;
  stopSpeaking(false);
  if (serverDown) return browserSpeak(text, opts);
  const voice = opts.voice ?? 'Trúc Ly';
  const pieces = splitForSpeech(text);
  const blobs: (Promise<Blob> | undefined)[] = [];
  // One request at a time, in order: the next starts when the previous has arrived (the server's lock would otherwise serve them in any order).
  const request = (i: number) => {
    if (i >= pieces.length || blobs[i]) return;
    blobs[i] = fetchWav(pieces[i], voice);
    blobs[i]!.then(() => request(i + 1), () => undefined);
  };
  request(0);
  let started = false;
  const fail = () => {
    serverDown = true; // stop retrying for the session; browser voice from now on
    setTimeout(() => (serverDown = false), 30_000);
    if (mine === token) browserSpeak(text, opts);
  };
  const play = (i: number): void => {
    blobs[i]!
      .then((blob) => {
        if (mine !== token) return; // a newer line replaced this one
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        current = audio;
        const done = () => {
          URL.revokeObjectURL(url);
          if (current === audio) current = null;
          if (mine !== token) return;
          if (i + 1 < pieces.length) play(i + 1);
          else opts.onEnd?.();
        };
        audio.onended = done;
        audio.onerror = done;
        audio.onplay = () => {
          if (!started) opts.onStart?.();
          started = true;
        };
        return audio.play().catch(done);
      })
      .catch(() => (started ? opts.onEnd?.() : fail()));
  };
  play(0);
}

export function stopSpeaking(invalidate = true): void {
  if (invalidate) token++;
  if (current) {
    current.pause();
    current = null;
  }
  if (ttsSupported()) window.speechSynthesis.cancel();
}
