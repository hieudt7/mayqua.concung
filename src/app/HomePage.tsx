import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { currentSky } from '@/features/companion/weather';
import { pickGreeting } from '@/features/companion/greetings';
import { Mascot } from '@/features/companion/components/Mascot';
import { useCompanion } from '@/features/companion/CompanionProvider';
import { SPEECH } from '@/features/companion/speech';
import { noSpeechLine, replyFor } from '@/features/companion/chat';
import { warmSpeech, voiceFor } from '@/features/companion/audio/TextToSpeech';
import { narratorVoice } from '@/features/companion/audio/voices';
import { anyPlayable, rhymeFor, type Rhyme } from '@/features/poems/poems';
import { anyPlayableStory, availableTopics, namesTopic, storyFor, wantsStory, type Story } from '@/features/stories/stories';
import { startListening, sttSupported, type SttSession } from '@/features/companion/audio/SpeechToText';
import { CoinBadge, Page } from '@/shared/components/ui';
import { selectActiveChild, useProfileStore } from '@/features/onboarding/profileStore';
import { useBalance } from '@/features/economy/economyStore';
import { useViewport } from '@/shared/hooks/useViewport';

const greeted = new Set<string>();

export default function HomePage() {
  const nav = useNavigate();
  const child = useProfileStore(selectActiveChild)!;
  const coins = useBalance(child.id);
  const { sprite, state, mascot, say, silence, emit, childName } = useCompanion();
  const micEnabled = useProfileStore((st) => st.settings.micEnabled);
  const soundOn = useProfileStore((st) => st.settings.soundOn);
  const weatherOn = useProfileStore((st) => st.settings.weatherOn !== false);
  const nameRef = useRef(childName);
  nameRef.current = childName;
  const greetToken = useRef(0);
  // time of day, weekend and (if the parent allowed it) the weather decide what the mascot says
  const greet = useCallback(async () => {
    const token = ++greetToken.current;
    const sky = weatherOn ? await currentSky() : null;
    if (token !== greetToken.current) return; // a newer greeting (or leaving the page) replaced this one
    // remember the last 20 greetings so the child hears a different one for many visits
    let recent: string[] = [];
    try { recent = JSON.parse(localStorage.getItem('kd.greet.recent') ?? '[]') as string[]; } catch { /* first run */ }
    const line = pickGreeting({ now: new Date(), sky, recent });
    try { localStorage.setItem('kd.greet.recent', JSON.stringify([...recent, line].slice(-20))); } catch { /* ignore */ }
    say(line.replaceAll('{name}', nameRef.current), 'GAME_ENTER');
  }, [say, weatherOn]);
  const [listening, setListening] = useState(false);
  const [bubble, setBubble] = useState<string | null>(null);
  const [storyAsk, setStoryAsk] = useState(false); // the mascot has asked what story the child would like
  const session = useRef<SttSession | null>(null);
  const bubbleTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // The mascot's answer is also shown as text, because sound may be off. Nothing the child says is kept or shown.
  const reply = useCallback(
    (text: string, event: 'GAME_ENTER' | 'QUESTION_START', opts?: { shown?: string; ms?: number; voice?: string; onEnd?: () => void }) => {
      setBubble(opts?.shown ?? text);
      say(text, event, opts?.voice || opts?.onEnd ? { voice: opts.voice, onEnd: opts.onEnd } : undefined);
      clearTimeout(bubbleTimer.current);
      bubbleTimer.current = setTimeout(() => {
        setBubble(null);
        if (!soundOn) silence(); // nothing will fire SPEECH_END when the sound is off
      }, opts?.ms ?? 6000);
    },
    [say, silence, soundOn],
  );

  // A rhyme is read line by line, so it stays on screen long enough to read along (about 90 ms per character).
  const readRhyme = useCallback(
    (r: Rhyme) => {
      const spoken = `${r.intro} ${r.lines.join('. ')}`;
      const shown = `${r.intro}\n\n${r.lines.join('\n')}${r.hint ? `\n\nCách chơi: ${r.hint}` : ''}`;
      const voice = narratorVoice(); // rhymes use the narrator voice, not the mascot's
      const read = () => reply(spoken, 'GAME_ENTER', { shown, ms: Math.max(8000, shown.length * 90), voice });
      if (!soundOn) return read();
      // The rhyme takes a few seconds to synthesize: the mascot says it is fetching the book (a fixed line, cached) while the first lines are prepared.
      warmSpeech(spoken, voice);
      reply(SPEECH.rhyme.fetching, 'GAME_ENTER', { ms: 6000, onEnd: read });
    },
    [reply, soundOn],
  );
  // A story is long, so the bubble shows only its title and the mascot reads it with the narrator's voice.
  const readStory = useCallback(
    (st: Story) => {
      const spoken = `${st.intro} ${st.paragraphs.join(' ')}`;
      const voice = narratorVoice();
      const read = () => reply(spoken, 'GAME_ENTER', { shown: `${st.intro}\n\n📖 ${st.entry.title}`, ms: Math.max(8000, spoken.length * 75), voice });
      if (!soundOn) return read();
      warmSpeech(spoken, voice);
      reply(SPEECH.story.fetching, 'GAME_ENTER', { ms: 6000, onEnd: read });
    },
    [reply, soundOn],
  );
  // The child's answer (spoken or from a button) picks the story; nothing they say is kept.
  const chooseStory = (answer: string) => {
    setStoryAsk(false);
    const r = storyFor(answer, nameRef.current);
    if (r.story) readStory(r.story);
    else if (r.note) reply(r.note, 'QUESTION_START');
  };
  const askStory = () => {
    silence();
    setStoryAsk(true);
    // the mascot asks, then listens if the parent allowed the microphone; the buttons below always work
    reply(SPEECH.story.ask.replaceAll('{name}', nameRef.current), 'QUESTION_START', { ms: 120_000, onEnd: micEnabled && sttSupported() ? () => listen(chooseStory) : undefined });
  };
  const storiesAvailable = anyPlayableStory();
  // The "Nghe đồng dao" button needs no microphone, so it works for the youngest children too.
  const rhymeAvailable = anyPlayable();
  const onRhymeButton = () => {
    silence();
    setStoryAsk(false);
    const r = rhymeFor('đồng dao', nameRef.current);
    if (r?.rhyme) readRhyme(r.rhyme);
    else if (r?.note) reply(r.note, 'QUESTION_START');
  };

  // Push-to-talk, one utterance per tap. Needs the parent's mic switch (Phụ huynh); the mascot stops talking first
  // so it does not hear itself. `onHeard` gets what was said; silence and errors are answered here.
  const listen = (onHeard: (text: string) => void) => {
    silence();
    setBubble(null);
    let heard = false;
    emit('LISTEN_START', { silent: true });
    setListening(true);
    session.current = startListening({
      onResult: (text) => {
        heard = true;
        emit('LISTEN_STOP', { silent: true });
        if (text) onHeard(text);
        else reply(noSpeechLine(nameRef.current), 'QUESTION_START');
      },
      onError: (r) => {
        heard = true;
        emit('LISTEN_STOP', { silent: true });
        reply(r === 'denied' || r === 'unsupported' ? 'Mình chưa dùng được micro trên máy này. Bé nhờ ba mẹ kiểm tra giúp nhé!' : noSpeechLine(nameRef.current), 'QUESTION_START');
      },
      onEnd: () => {
        setListening(false);
        if (!heard) silence(); // stopped before anything was said: back to idle
      },
    });
  };
  const onMic = () => {
    if (listening) return session.current?.stop();
    if (!micEnabled) return reply('Bé nhờ ba mẹ bật micro trong mục Phụ huynh để nói chuyện với mình nhé!', 'QUESTION_START');
    setStoryAsk(false);
    listen((text) => {
      const rhyme = rhymeFor(text, nameRef.current);
      if (rhyme?.rhyme) readRhyme(rhyme.rhyme);
      else if (rhyme?.note) reply(rhyme.note, 'QUESTION_START');
      else if (storiesAvailable && wantsStory(text)) {
        // "kể truyện về con thỏ" is answered at once; a bare "kể truyện" makes the mascot ask what the child likes
        if (namesTopic(text)) chooseStory(text);
        else askStory();
      } else reply(replyFor(text, nameRef.current), 'GAME_ENTER');
    });
  };
  // Have the "fetching the book" line synthesized ahead, so it plays the moment the child taps the rhyme button.
  useEffect(() => {
    if (!soundOn) return;
    if (rhymeAvailable) warmSpeech(SPEECH.rhyme.fetching, voiceFor(mascot));
    if (storiesAvailable) warmSpeech(SPEECH.story.fetching, voiceFor(mascot));
  }, [soundOn, rhymeAvailable, storiesAvailable, mascot]);
  useEffect(() => () => { session.current?.stop(); clearTimeout(bubbleTimer.current); }, []);

  const vp = useViewport();
  // Landscape-short screens put the mascot beside the actions; everything else stacks. Sizes follow the scarcer axis.
  const mascotSize = Math.round(Math.max(96, Math.min(vp.short ? vp.h * 0.62 : vp.h * 0.34, vp.w * 0.6, 300)));

  // Greet once per child per page load. Browsers may block speech until the first tap; the visual greeting still shows.
  // StrictMode (dev) unmounts immediately after mounting: that instant cleanup must not consume the greeting.
  useEffect(() => {
    const mounted = performance.now();
    if (!greeted.has(child.id)) {
      greeted.add(child.id);
      void greet();
    }
    return () => {
      if (performance.now() - mounted < 100) greeted.delete(child.id);
      greetToken.current++;
      silence();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [child.id, silence]);

  return (
    <Page bg="clouds">
      <div className="topbar">
        <CoinBadge amount={coins} />
        <nav className="h-nav" aria-label="Menu">
          <button type="button" className="btn ghost chip" onClick={() => nav('/shop')}>Cửa hàng</button>
          <button type="button" className="btn ghost chip" onClick={() => nav('/inventory')}>Túi đồ</button>
          <button type="button" className="btn ghost chip" onClick={() => nav('/mascots')}>Bạn đồng hành</button>
          <button type="button" className="btn ghost chip" onClick={() => nav('/parent')}>Phụ huynh</button>
        </nav>
      </div>
      <div className="page-center" style={{ flexDirection: vp.short ? 'row' : 'column', maxWidth: 980, gap: vp.short ? 24 : undefined, justifyContent: 'center' }}>
        <button type="button" onClick={() => void greet()} aria-label={`Chạm vào bạn ${mascot === 'bunny' ? 'Thỏ' : 'Mèo'} để nghe chào`} style={{ background: 'none', border: 0, padding: 0, flex: '0 0 auto' }}>
          <Mascot mascot={mascot} sprite={sprite} size={mascotSize} talking={state.activity === 'TALKING'} listening={listening} />
        </button>
        <div style={{ display: 'grid', gap: 'clamp(8px, 2vh, 18px)', justifyItems: 'center', minWidth: 0 }}>
          <h1 className="title">Chào {child.displayName}!</h1>
          {bubble && <p role="status" className="card subtitle" style={{ margin: 0, maxWidth: 420, textAlign: 'center', whiteSpace: 'pre-line' }}>{bubble}</p>}
          {sttSupported() && (
            <button type="button" className="btn sky" aria-pressed={listening} onClick={onMic}>
              {listening ? '🎤 Đang nghe… bấm để dừng' : '🎤 Nói chuyện với mình'}
            </button>
          )}
          {rhymeAvailable && (
            <button type="button" className="btn mint" onClick={onRhymeButton}>
              🎵 Nghe đồng dao
            </button>
          )}
          {storiesAvailable && (
            <button type="button" className="btn lilac" onClick={askStory}>
              📖 Nghe truyện cổ tích
            </button>
          )}
          {storyAsk && (
            <div className="row-wrap" role="group" aria-label="Bé thích nghe truyện về gì?">
              {availableTopics().map((t) => (
                <button key={t.label} type="button" className="btn chip sun" onClick={() => chooseStory(t.query)}>
                  {t.emoji} {t.label}
                </button>
              ))}
              <button type="button" className="btn chip ghost" onClick={() => chooseStory('')}>🎲 Mình chọn giúp bé</button>
            </div>
          )}
          <div className="row-wrap" style={{ flexDirection: vp.compact && !vp.short ? 'column' : 'row' }}>
            <button type="button" className="btn big sun" onClick={() => nav('/learning')}>📚 Học bài</button>
            <button type="button" className="btn big mint" onClick={() => nav('/exercises')}>✏️ Bài tập</button>
            <button type="button" className="btn big lilac" onClick={() => nav('/games')}>🎮 Trò chơi</button>
          </div>
        </div>
      </div>
    </Page>
  );
}
