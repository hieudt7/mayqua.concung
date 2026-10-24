/**
 * STT adapter for the child's name. Push-to-talk only: nothing starts until `start()` is called from a user gesture,
 * and no audio is stored. The provider here is the browser Web Speech API; replace with the `voice-transcribe`
 * Edge Function (MediaRecorder upload) behind the same interface when a provider is chosen.
 */
export interface SttSession {
  stop: () => void;
}
export interface SttCallbacks {
  onResult: (draft: string) => void;
  onError: (reason: 'unsupported' | 'denied' | 'no-speech' | 'failed') => void;
  onEnd: () => void;
}

interface RecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}
type RecognitionCtor = new () => RecognitionLike;

const getCtor = (): RecognitionCtor | null => {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

export const sttSupported = () => typeof window !== 'undefined' && getCtor() !== null;

export function startListening(cb: SttCallbacks): SttSession | null {
  const Ctor = getCtor();
  if (!Ctor) {
    cb.onError('unsupported');
    cb.onEnd();
    return null;
  }
  const rec = new Ctor();
  rec.lang = 'vi-VN';
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  rec.onresult = (e) => cb.onResult(e.results[0]?.[0]?.transcript?.trim() ?? '');
  rec.onerror = (e) => cb.onError(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'denied' : e.error === 'no-speech' ? 'no-speech' : 'failed');
  rec.onend = () => cb.onEnd();
  try {
    rec.start();
  } catch {
    cb.onError('failed');
    cb.onEnd();
    return null;
  }
  return { stop: () => rec.stop() };
}
