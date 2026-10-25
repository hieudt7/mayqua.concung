import { useEffect, useMemo, useReducer, useRef, useState, type ImgHTMLAttributes } from 'react';
import { useNavigate } from 'react-router-dom';
import { CoinBadge } from '@/shared/components/ui';
import { confettiRain } from '@/shared/fx/fx';
import { useViewport } from '@/shared/hooks/useViewport';
import { selectActiveChild, useProfileStore } from '@/features/onboarding/profileStore';
import { useBalance } from '@/features/economy/economyStore';
import { useCompanion } from '@/features/companion/CompanionProvider';
import { CHUC_MUNG } from '@/features/companion/cheers';
import { uiSrc } from '@/shared/lib/assets';
import { recordMiniGameRound } from '@/features/learning/services/learningService';
import { Board } from './Board';
import { LetterSprite } from './LetterSprite';
import { Mascot } from '@/features/companion/components/Mascot';
import type { SpriteState } from '@/shared/lib/assets';
import { ALPHABET, LEVELS, ROUNDS_PER_LEVEL, WORLDS, currentLetter, houseLetters, letterSpoken, lettersFor, levelDef, levelReducer, optionsFor, startLevel, type LevelDef, type World } from './maze';
import { ASPECT } from './walk';
import { TILE_COLORS, bg, hasPaintedLetter, houseSprite, mapThumb, sprite } from './assets';
import { mazeAudio, tuneOfWorld } from './audio';
import type { Sfx } from '@/shared/audio/ChiptunePlayer';
import { levelUnlocked, useMazeProgress, worldUnlocked } from './progress';
import './maze.css';

const Img = ({ name, ...rest }: { name: string } & ImgHTMLAttributes<HTMLImageElement>) => <img src={sprite(name)} alt="" draggable={false} {...rest} />;
const newId = () => globalThis.crypto?.randomUUID?.() ?? `m-${Date.now()}-${Math.random().toString(16).slice(2)}`;

/**
 * The mascot the child chose (bunny, cat or shiba) in the pose the moment needs. `of` is its height as a fraction of the screen's
 * height; it is placed by the `bunny` class of the card it stands on (the class name is older than the cat and the shiba).
 */
function MazeMascot({ pose, of, className = 'bunny' }: { pose: SpriteState; of: number; className?: string }) {
  const { mascot } = useCompanion();
  const vp = useViewport();
  const size = Math.round(Math.max(64, Math.min(vp.h * of * (vp.w < 560 ? 0.62 : 1), 340)));
  return (
    <span className={`mz-mascot ${className}`} style={{ width: size, height: size }}>
      <Mascot mascot={mascot} sprite={pose} size={size} />
    </span>
  );
}

function ImageButton({ name, label, width, onClick, disabled }: { name: string; label: string; width: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" className="mz-imgbtn" aria-label={label} onClick={onClick} disabled={disabled} style={{ width }}>
      <Img name={name} />
    </button>
  );
}

/** A purple ribbon with the title written on it (the art's blank ribbon). */
function Ribbon({ children, width = 'min(80cqw, 460px, 44cqh)' }: { children: string; width?: string }) {
  return (
    <div className="mz-ribbon" style={{ width }}>
      <Img name="ribbon-blank" />
      <span>{children}</span>
    </div>
  );
}

type Screen = 'title' | 'worlds' | 'levels' | 'info' | 'play' | 'collection';
const WORLD_OF = (level: number) => WORLDS.find((w) => w.levels.includes(level))!;

export default function MazePage() {
  const nav = useNavigate();
  const child = useProfileStore(selectActiveChild)!;
  const soundOn = useProfileStore((s) => s.settings.soundOn);
  const coins = useBalance(child.id);
  const musicOn = useMazeProgress((s) => s.musicOn);
  const [screen, setScreen] = useState<Screen>('title');
  const [level, setLevel] = useState(1);
  const [world, setWorld] = useState<World>(WORLDS[0]);
  const [attempt, setAttempt] = useState(0);
  const [tapped, setTapped] = useState(false); // browsers start audio only after a tap
  const leave = () => nav('/games');
  const { say, silence, childName } = useCompanion();
  // the mascot welcomes the child when the game opens, and says what the level is about
  useEffect(() => {
    if (screen === 'title') say(`Chào ${childName}! Mình cùng giúp các chữ cái về nhà nhé!`);
    if (screen === 'info') say(`Màn ${level}! Hôm nay mình giúp các chữ ${levelDef(level).pool.slice(0, 4).map(letterSpoken).join(', ')} về nhà nhé!`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);
  useEffect(() => silence, [silence]);

  // each world has its own background music; the title and the list of worlds play the garden's
  const musicWorld = screen === 'title' || screen === 'worlds' || screen === 'collection' ? WORLDS[0].id : world.id;
  useEffect(() => { mazeAudio.setTune(tuneOfWorld(musicWorld)); }, [musicWorld]);
  const wantMusic = soundOn && musicOn && tapped;
  useEffect(() => {
    if (wantMusic) mazeAudio.startMusic(0.14);
    else mazeAudio.stopMusic();
  }, [wantMusic]);
  useEffect(() => () => { mazeAudio.setTune(tuneOfWorld(1)); mazeAudio.stopMusic(); }, []);

  const back: Partial<Record<Screen, Screen>> = { worlds: 'title', levels: 'worlds', info: 'levels', collection: 'title' };
  return (
    <main className="mz-root" onPointerDownCapture={() => { if (!tapped) { mazeAudio.unlock(); setTapped(true); } }}>
      <div className="mz-stage">
        <img className="mz-still" src={bg(screen === 'title' ? 'garden-path' : 'garden')} alt="" draggable={false} />
        {screen === 'title' && <Title onStart={() => setScreen('worlds')} onCollection={() => setScreen('collection')} />}
        {screen === 'worlds' && <Worlds childId={child.id} onPick={(w) => { setWorld(w); setScreen('levels'); }} />}
        {screen === 'levels' && <Levels childId={child.id} world={world} onPick={(n) => { setLevel(n); setScreen('info'); }} />}
        {screen === 'info' && <Info level={levelDef(level)} onStart={() => { setAttempt((a) => a + 1); setScreen('play'); }} />}
        {screen === 'play' && (
          <Play
            key={attempt}
            level={levelDef(level)}
            soundOn={soundOn}
            onAgain={() => setAttempt((a) => a + 1)}
            onNext={() => { setLevel(level + 1); setWorld(WORLD_OF(level + 1)); setAttempt((a) => a + 1); }}
            onLevels={() => { setWorld(WORLD_OF(level)); setScreen('levels'); }}
            onCollection={() => setScreen('collection')}
          />
        )}
        {screen === 'collection' && <Collection childId={child.id} soundOn={soundOn} />}
        {screen !== 'play' && (
          <div className="mz-top">
            <ImageButton name="icon-home" label={screen === 'title' ? 'Về danh sách trò chơi' : 'Quay lại'} width="clamp(44px, 9cqh, 64px)" onClick={() => (back[screen] ? setScreen(back[screen]!) : leave())} />
            <span style={{ flex: 1 }} />
            <MusicButton />
            <CoinBadge amount={coins} />
          </div>
        )}
      </div>
    </main>
  );
}

function MusicButton() {
  const musicOn = useMazeProgress((s) => s.musicOn);
  const setMusic = useMazeProgress((s) => s.setMusic);
  return (
    <button type="button" className="mz-imgbtn" aria-pressed={musicOn} aria-label={musicOn ? 'Tắt nhạc' : 'Bật nhạc'} onClick={() => setMusic(!musicOn)} style={{ width: 'clamp(40px, 8cqh, 56px)' }}>
      <Img name={musicOn ? 'sound-on' : 'sound-off'} />
    </button>
  );
}

function Title({ onStart, onCollection }: { onStart: () => void; onCollection: () => void }) {
  return (
    <div className="mz-screen">
      <img src={sprite('logo')} alt="Thỏ con mê cung chữ cái" draggable={false} style={{ width: 'min(92cqw, 640px, 76cqh)' }} />
      <div className="mz-abc" aria-hidden>
        {['A', 'B', 'C'].map((l) => <span key={l} className="hop"><LetterSprite letter={l} height="min(14cqh, 18cqw)" label="" /></span>)}
      </div>
      <ImageButton name="btn-start" label="Bắt đầu" width="min(62cqw, 340px, 38cqh)" onClick={onStart} />
      <ImageButton name="btn-collection" label="Bộ sưu tập" width="min(52cqw, 280px, 32cqh)" onClick={onCollection} />
    </div>
  );
}

function Worlds({ childId, onPick }: { childId: string; onPick: (w: World) => void }) {
  const done = useMazeProgress((st) => st.done[childId]);
  return (
    <div className="mz-screen">
      <Img name="ribbon-worlds" alt="Chọn thế giới" style={{ width: 'min(86cqw, 480px, 46cqh)' }} />
      <div className="mz-worlds">
        {WORLDS.map((w) => {
          const open = worldUnlocked(done, w.id);
          return (
            <button key={w.id} type="button" className={`mz-world ${open ? '' : 'locked'}`} disabled={!open} onClick={() => onPick(w)} aria-label={open ? w.name : `${w.name} (chưa mở)`}>
              <img src={mapThumb(w.map)} alt="" draggable={false} />
              {!open && <Img name="lock" className="lock" />}
              <b>{w.name}</b>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Levels({ childId, world, onPick }: { childId: string; world: World; onPick: (n: number) => void }) {
  const done = useMazeProgress((s) => s.done[childId]);
  return (
    <div className="mz-screen">
      <Ribbon width="min(86cqw, 520px, 46cqh)">{world.name.toUpperCase()}</Ribbon>
      <div className={`mz-levels ${world.levels.length > 6 ? 'many' : ''}`} role="group" aria-label="Chọn màn chơi">
        {world.levels.map((n) => {
          const l = levelDef(n);
          const open = levelUnlocked(done, l.n);
          const finished = (done ?? []).includes(l.n);
          return (
            <button key={l.n} type="button" className={`mz-level ${open ? '' : 'locked'}`} disabled={!open} onClick={() => onPick(l.n)} aria-label={open ? `Màn ${l.n}${finished ? ', đã xong' : ''}` : `Màn ${l.n} (chưa mở)`}>
              <img src={mapThumb(l.map)} alt="" draggable={false} />
              <span className="num">{l.n}</span>
              {!open && <Img name="lock" className="lock" />}
              <span className="stars" aria-hidden>
                {[0, 1, 2].map((i) => <img key={i} src={uiSrc('rewards/gold-star')} alt="" draggable={false} className={finished ? '' : 'off'} />)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const TileLetter = ({ letter, i, size }: { letter: string; i: number; size?: string }) => (
  <span className="mz-chip" style={{ background: TILE_COLORS[i % 4].bg, borderColor: TILE_COLORS[i % 4].border, color: TILE_COLORS[i % 4].ink, fontSize: size }}>{letter}</span>
);

function Info({ level, onStart }: { level: LevelDef; onStart: () => void }) {
  return (
    <div className="mz-screen">
      <Ribbon>{`MÀN ${level.n}`}</Ribbon>
      <section className="mz-card info">
        <img className="thumb" src={mapThumb(level.map)} alt="" draggable={false} />
        <div className="body">
          <b>Nội dung học</b>
          <div className="row">{level.pool.map((l, i) => <TileLetter key={l} letter={l} i={i} />)}</div>
          <ul>
            <li>Nhận biết chữ cái</li>
            <li>Nghe và chọn chữ</li>
            <li>Di chuyển qua mê cung</li>
          </ul>
        </div>
        <MazeMascot pose="pointing" of={0.26} />
      </section>
      <ImageButton name="btn-start" label="Bắt đầu" width="min(56cqw, 300px, 34cqh)" onClick={onStart} />
    </div>
  );
}

function Collection({ childId, soundOn }: { childId: string; soundOn: boolean }) {
  const have = useMazeProgress((s) => s.letters[childId]) ?? [];
  const { say } = useCompanion();
  return (
    <div className="mz-screen mz-collection">
      <Img name="ribbon-collection" alt="Bộ sưu tập chữ cái" style={{ width: 'min(90cqw, 520px, 44cqh)' }} />
      <p className="mz-saying">Bé đã giúp {have.length}/{ALPHABET.length} chữ về nhà. Chạm vào chữ để nghe tên chữ!</p>
      <div className="mz-letters" role="group" aria-label="Các chữ cái">
        {ALPHABET.map((l) => {
          const got = have.includes(l);
          return (
            <button key={l} type="button" className={`mz-lt ${got ? '' : 'locked'}`} disabled={!got} aria-label={got ? `Chữ ${l}` : 'Chưa có'} onClick={() => { if (soundOn) say(`Chữ ${letterSpoken(l)}`); }}>
              <LetterSprite letter={l} height="min(9cqh, 12cqw)" still={!got} label="" />
              {!got && <Img name="lock" className="lock" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Play({ level, soundOn, onAgain, onNext, onLevels, onCollection }: { level: LevelDef; soundOn: boolean; onAgain: () => void; onNext: () => void; onLevels: () => void; onCollection: () => void }) {
  const child = useProfileStore(selectActiveChild)!;
  const coins = useBalance(child.id);
  const { say, silence, childName } = useCompanion();
  const complete = useMazeProgress((s) => s.complete);
  const [state, dispatch] = useReducer(levelReducer, level, (l) => startLevel(lettersFor(l)));
  const letter = currentLetter(state);
  const [resetKey, setResetKey] = useState(0);
  const [hints, setHints] = useState(3);
  const [hintOn, setHintOn] = useState(false);
  const [paused, setPaused] = useState(false);
  const [gain, setGain] = useState<number | null>(null);
  const roundId = useRef(newId());
  const vp = useViewport();
  const nameRef = useRef(childName);
  nameRef.current = childName;
  const sfx = (name: Sfx) => { if (soundOn) mazeAudio.sfx(name); };
  const sayLine = (text: string) => say(text);

  // a new garden for every letter (and the options and houses that go with it)
  const round = state.round;
  // the letters on the houses of the picture: the right one somewhere among the others (new for every letter)
  const houses = useMemo(() => houseLetters(level, state.letters[round]), [level, state.letters, round]); // eslint-disable-line react-hooks/exhaustive-deps
  const options = useMemo(() => optionsFor(level, state.letters[round]), [level, state.letters, round]);
  const spoken = letterSpoken(letter);

  useEffect(() => {
    if (state.phase === 'pick') sayLine(`Bé ơi, giúp chữ ${spoken} về nhà nhé!`);
    if (state.phase === 'right') { sfx('correct'); sayLine(`Đúng rồi! Đây là chữ ${spoken}! Bây giờ hãy đưa chữ ${spoken} đi tìm nhà nhé!`); }
    if (state.phase === 'wrongHouse') { sfx('trip'); sayLine(`Chưa đúng rồi! Bé vào nhầm nhà rồi. Đây là nhà chữ ${letterSpoken(state.mistaken!)}. Mình tìm nhà chữ ${spoken} nhé!`); }
    if (state.phase === 'home') sfx('home');
    if (state.phase === 'done') {
      sfx('finish');
      confettiRain();
      complete(child.id, level.n, state.letters);
      setGain(recordMiniGameRound({ childId: child.id, gameId: 'maze', roundId: roundId.current, mistakes: state.mistakes }).coins);
      sayLine(`Hoàn thành rồi! Bạn đã giúp ${ROUNDS_PER_LEVEL} chữ về nhà!`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.phase, state.round]);
  // a wrong pick is only told, aloud and on screen, and the question stays
  useEffect(() => {
    if (state.phase === 'pick' && state.mistaken) sayLine(`Chưa đúng rồi! Bé chọn chữ khác nhé! Mình tìm chữ ${spoken}.`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.mistakes]);
  useEffect(() => silence, [silence]);
  // the right letter: the popup stays for two seconds, then the maze (nothing to press)
  useEffect(() => {
    if (state.phase !== 'right') return;
    const t = setTimeout(() => dispatch({ type: 'continue' }), 2000);
    return () => clearTimeout(t);
  }, [state.phase, state.round]);
  // the wrong house: a popup for two seconds, with the letter left where it is (nothing to press); then the child drags on
  useEffect(() => {
    if (state.phase !== 'wrongHouse') return;
    const t = setTimeout(() => dispatch({ type: 'again' }), 2000);
    return () => clearTimeout(t);
  }, [state.phase, state.mistakes]);
  // the letter is home: the mascot cheers the child, and the scene stays until it has finished speaking (at least 2.8 s, at most
  // 10 s), so the next question does not cut the cheer off
  useEffect(() => {
    if (state.phase !== 'home') return;
    const praise = CHUC_MUNG[Math.floor(Math.random() * CHUC_MUNG.length)].replaceAll('{name}', nameRef.current);   // hoan hô, giỏi quá, chúc mừng...
    let spokenDone = !soundOn;
    let minDone = false;
    const go = () => { if (spokenDone && minDone) dispatch({ type: 'next' }); };
    const min = setTimeout(() => { minDone = true; go(); }, 2800);
    const max = setTimeout(() => dispatch({ type: 'next' }), 10000);
    // only a short cheer (hoan hô, giỏi quá...), nothing built around the letter: it is ready at once and the scene is not held up
    say(praise, undefined, { onEnd: () => { spokenDone = true; go(); } });
    return () => { clearTimeout(min); clearTimeout(max); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.phase, state.round]);
  useEffect(() => { setHintOn(false); setResetKey((k) => k + 1); }, [round]);
  useEffect(() => {
    if (!hintOn) return;
    const t = setTimeout(() => setHintOn(false), 3500);
    return () => clearTimeout(t);
  }, [hintOn]);

  // the picture gets as much of the screen as it can, below the top bar
  const width = Math.floor(Math.min(vp.w * 0.99, (vp.h - 64) / ASPECT));

  // Development only: lets browser tests read the garden.
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__maze = { map: level.map, houses, letter, width };
  if (state.phase === 'done') return <Complete level={level} letters={state.letters} coins={coins} gain={gain} onAgain={onAgain} onNext={onNext} onLevels={onLevels} onCollection={onCollection} />;
  const pickPhase = state.phase === 'pick' || state.phase === 'right';
  const houseImg = houseSprite(letter);

  return (
    <div className="mz-play">
      <div className="mz-boardwrap">
        <Board mapN={level.map} houses={houses} letter={letter} width={width} hint={hintOn} resetKey={resetKey} locked={state.phase !== 'maze'} onArrive={(l) => dispatch({ type: 'arrive', houseLetter: l })} />
      </div>

      <div className="mz-top">
        <ImageButton name="icon-pause" label="Tạm dừng" width="clamp(44px, 9cqh, 64px)" onClick={() => setPaused(true)} />
        <div className="mz-prompt" role="status">
          <span>Giúp chữ <b>{letter}</b> về nhà nhé!</span>
          <button type="button" className="mz-imgbtn" aria-label="Nghe lại" onClick={() => sayLine(`Giúp chữ ${spoken} về nhà nhé!`)} style={{ width: 'clamp(30px, 6cqh, 40px)' }}><Img name="sound-on" /></button>
        </div>
        <CoinBadge amount={coins} />
      </div>
      <div className="mz-side">
        <button type="button" className="mz-imgbtn mz-hint" aria-label={`Gợi ý, còn ${hints} lần`} disabled={hints === 0 || state.phase !== 'maze'} onClick={() => { setHints((h) => h - 1); setHintOn(true); sfx('pop'); }}>
          <Img name="icon-bulb" />
          <span className="badge">{hints}</span>
        </button>
        <button type="button" className="mz-imgbtn" aria-label="Đưa chữ về chỗ bắt đầu" disabled={state.phase !== 'maze'} onClick={() => { setResetKey((k) => k + 1); sfx('pop'); }}>
          <Img name="icon-retry" />
        </button>
      </div>

      {pickPhase && (
        <div className="mz-modal">
          {state.phase === 'pick' && (
            <section className="mz-card pick" aria-label="Chọn chữ cái">
              <MazeMascot pose="happy" of={0.26} />
              <div className="bubble">
                <span>Bé ơi, giúp chữ <b>{letter}</b> về nhà nhé!</span>
                <button type="button" className="mz-imgbtn" aria-label="Nghe lại" onClick={() => sayLine(`Bé ơi, giúp chữ ${spoken} về nhà nhé!`)} style={{ width: 'clamp(30px, 6cqh, 40px)' }}><Img name="sound-on" /></button>
              </div>
              <LetterSprite className="big" letter={letter} height="min(22cqh, 28cqw)" />
              <div className="opts" role="group" aria-label="Chọn đúng chữ cái">
                {options.map((o, i) => (
                  <button key={o} type="button" className={`mz-opt ${state.missed.includes(o) ? 'no' : ''}`} aria-label={`Chữ ${o}`} aria-disabled={state.missed.includes(o) || undefined} onClick={() => { if (state.missed.includes(o)) return; sfx(o === letter ? 'pop' : 'trip'); dispatch({ type: 'pick', letter: o }); }} style={{ background: TILE_COLORS[i].bg, borderColor: TILE_COLORS[i].border, color: TILE_COLORS[i].ink }}>{o}</button>
                ))}
              </div>
              {state.mistaken && <p key={state.mistakes} className="oops" role="status">Chưa đúng rồi! Bé chọn chữ khác nhé!</p>}
            </section>
          )}
          {state.phase === 'right' && (
            <section className="mz-card verdict good" role="alertdialog" aria-label="Đúng rồi">
              <div className="mz-banner good"><img src={uiSrc('rewards/gold-star')} alt="" draggable={false} /><b>Đúng rồi!</b><img src={uiSrc('rewards/gold-star')} alt="" draggable={false} /></div>
              <LetterSprite className="big" letter={letter} height="min(22cqh, 28cqw)" />
              <p className="say">Đây là chữ <b>{letter}</b>!<br />Bây giờ hãy đưa chữ <b>{letter}</b> đi tìm nhà nhé!</p>
              <MazeMascot pose="celebrate" of={0.28} />
            </section>
          )}
        </div>
      )}
      {state.phase === 'wrongHouse' && (
        <div className="mz-modal">
          <section className="mz-card verdict bad house" role="alertdialog" aria-label="Vào nhầm nhà rồi">
            <div className="mz-banner bad"><b>Chưa đúng rồi!</b></div>
            <p className="say wide">Bé vào nhầm nhà rồi.<br />Đây là nhà chữ <b>{state.mistaken}</b>, mình tìm nhà chữ <b>{letter}</b> nhé!</p>
            <MazeMascot pose="thinking" of={0.26} />
          </section>
        </div>
      )}
      {state.phase === 'home' && (
        <div className="mz-home" role="status" aria-label={`Chữ ${letter} đã về nhà`}>
          <img className="mz-still" src={bg('home')} alt="" draggable={false} />
          <div className="scene">
            <MazeMascot pose="celebrate" of={0.28} />
            <div className="door">
              <Img name={houseImg} className="house" />
              {!hasPaintedLetter(letter) && <span className="plaque" aria-hidden>{letter}</span>}
              <div className="glow" aria-hidden />
              <LetterSprite className="letter" letter={letter} state="walk" height="min(14cqh, 20cqw)" label="" />
            </div>
          </div>
          <div className="bubble">Giỏi quá!<br />Chữ <b>{letter}</b> đã về nhà rồi!</div>
        </div>
      )}
      {paused && (
        <div className="mz-modal" role="dialog" aria-label="Tạm dừng">
          <section className="mz-card pause">
            <Ribbon width="min(60cqw, 320px, 30cqh)">TẠM DỪNG</Ribbon>
            <ImageButton name="btn-continue" label="Tiếp tục" width="min(56cqw, 280px, 26cqh)" onClick={() => setPaused(false)} />
            <ImageButton name="btn-replay" label="Chơi lại" width="min(56cqw, 280px, 26cqh)" onClick={onAgain} />
            <ImageButton name="btn-other" label="Màn khác" width="min(56cqw, 280px, 26cqh)" onClick={onLevels} />
          </section>
        </div>
      )}
    </div>
  );
}

function Complete({ level, letters, coins, gain, onAgain, onNext, onLevels, onCollection }: { level: LevelDef; letters: string[]; coins: number; gain: number | null; onAgain: () => void; onNext: () => void; onLevels: () => void; onCollection: () => void }) {
  const hasNext = level.n < LEVELS.length;
  return (
    <div className="mz-screen mz-complete">
      <img className="mz-still" src={bg('home')} alt="" draggable={false} />
      <Ribbon width="min(86cqw, 480px, 44cqh)">{`HOÀN THÀNH MÀN ${level.n}!`}</Ribbon>
      <section className="mz-card done">
        <div className="mz-stars" aria-label="3 sao">
          {[0, 1, 2].map((i) => <img key={i} src={uiSrc('rewards/gold-star')} alt="" draggable={false} className="pop" style={{ animationDelay: `${(i + 1) * 140}ms` }} />)}
        </div>
        <p className="say">Bạn đã giúp {letters.length} chữ về nhà!</p>
        <div className="mz-found">
          {letters.map((l) => <LetterSprite key={l} letter={l} height="clamp(40px, 12cqh, 90px)" />)}
        </div>
        {gain !== null && <p className="subtitle" style={{ margin: 0, fontWeight: 800 }}>{gain > 0 ? `Bé nhận được +${gain} xu` : 'Hôm nay bé đã nhận đủ xu cho trò chơi này rồi'}</p>}
        <MazeMascot pose="celebrate" of={0.28} />
      </section>
      <div className="row-wrap" style={{ gap: 12 }}>
        <ImageButton name="btn-replay" label="Chơi lại" width="min(42cqw, 240px, 28cqh)" onClick={onAgain} />
        {hasNext ? <ImageButton name="btn-next" label="Màn tiếp theo" width="min(46cqw, 260px, 28cqh)" onClick={onNext} /> : <ImageButton name="btn-collection" label="Bộ sưu tập" width="min(46cqw, 260px, 28cqh)" onClick={onCollection} />}
      </div>
      <div className="mz-top">
        <ImageButton name="icon-home" label="Chọn màn khác" width="clamp(44px, 9cqh, 64px)" onClick={onLevels} />
        <span style={{ flex: 1 }} />
        <MusicButton />
        <CoinBadge amount={coins} delay={600} />
      </div>
    </div>
  );
}
