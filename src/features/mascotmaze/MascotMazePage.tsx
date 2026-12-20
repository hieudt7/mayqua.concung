import { useEffect, useMemo, useRef, useState, type ImgHTMLAttributes } from 'react';
import { useNavigate } from 'react-router-dom';
import { CoinBadge } from '@/shared/components/ui';
import { confettiRain } from '@/shared/fx/fx';
import { useViewport } from '@/shared/hooks/useViewport';
import { selectActiveChild, useProfileStore } from '@/features/onboarding/profileStore';
import { useBalance } from '@/features/economy/economyStore';
import { useCompanion } from '@/features/companion/CompanionProvider';
import { CHUC_MUNG } from '@/features/companion/cheers';
import { Mascot } from '@/features/companion/components/Mascot';
import { recordMiniGameRound } from '@/features/learning/services/learningService';
import { uiSrc, type SpriteState } from '@/shared/lib/assets';
import type { Sfx } from '@/shared/audio/ChiptunePlayer';
import { ASPECT } from '@/features/maze/walk';
import { bg, sprite } from '@/features/maze/assets';
import { LEVELS, TIERS, getLevelMap, levelDef, levelsOfTier, mapThumb, ratingOf, tierOf } from './maps';
import { mascotMazeAudio, tuneOfTier } from './audio';
import { levelUnlocked, useMascotMazeProgress } from './progress';
import { Board } from './Board';
import '@/features/maze/maze.css';
import './mascotmaze.css';

const Img = ({ name, ...rest }: { name: string } & ImgHTMLAttributes<HTMLImageElement>) => <img src={sprite(name)} alt="" draggable={false} {...rest} />;
const newId = () => globalThis.crypto?.randomUUID?.() ?? `mm-${Date.now()}-${Math.random().toString(16).slice(2)}`;
const HINTS = 3;

/** The bánh bao mascot (the game's hero, whichever mascot the child chose) in the pose the moment needs. */
function Hero({ pose, size, className = '' }: { pose: SpriteState; size: number; className?: string }) {
  return <span className={`mm-hero ${className}`} style={{ width: size, height: size }}><Mascot mascot="squishy" sprite={pose} size={size} /></span>;
}
function ImageButton({ name, label, width, onClick, disabled }: { name: string; label: string; width: string; onClick: () => void; disabled?: boolean }) {
  return <button type="button" className="mz-imgbtn" aria-label={label} onClick={onClick} disabled={disabled} style={{ width }}><Img name={name} /></button>;
}
function Ribbon({ children, width = 'min(80cqw, 460px, 44cqh)' }: { children: string; width?: string }) {
  return <div className="mz-ribbon" style={{ width }}><Img name="ribbon-blank" /><span>{children}</span></div>;
}
const Stars = ({ n, cls = '' }: { n: number; cls?: string }) => (
  <span className={`stars ${cls}`} aria-label={`${n} sao`}>
    {[0, 1, 2].map((i) => <img key={i} src={uiSrc('rewards/gold-star')} alt="" draggable={false} className={i < n ? '' : 'off'} style={{ animationDelay: `${(i + 1) * 160}ms` }} />)}
  </span>
);

type Screen = 'title' | 'levels' | 'play';

export default function MascotMazePage() {
  const nav = useNavigate();
  const child = useProfileStore(selectActiveChild)!;
  const soundOn = useProfileStore((s) => s.settings.soundOn);
  const musicOn = useMascotMazeProgress((s) => s.musicOn);
  const coins = useBalance(child.id);
  const [screen, setScreen] = useState<Screen>('title');
  const [level, setLevel] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [tapped, setTapped] = useState(false); // browsers start audio only after a tap
  const { say, silence, childName } = useCompanion();
  useEffect(() => {
    if (screen === 'title') say(`Chào ${childName}! Mình cùng đưa bạn Bánh Bao về nhà nhé!`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);
  useEffect(() => silence, [silence]);

  // each difficulty has its own tune; the title and the list play the easy one
  const musicTier = screen === 'play' ? levelDef(level).tier : 1;
  useEffect(() => { mascotMazeAudio.setTune(tuneOfTier(musicTier)); }, [musicTier]);
  const wantMusic = soundOn && musicOn && tapped;
  useEffect(() => {
    if (wantMusic) mascotMazeAudio.startMusic(0.13);
    else mascotMazeAudio.stopMusic();
  }, [wantMusic]);
  useEffect(() => () => { mascotMazeAudio.setTune(tuneOfTier(1)); mascotMazeAudio.stopMusic(); }, []);

  const start = (n: number) => { setLevel(n); setAttempt((a) => a + 1); setScreen('play'); };
  return (
    <main className="mz-root mm-root" onPointerDownCapture={() => { if (!tapped) { mascotMazeAudio.unlock(); setTapped(true); } }}>
      <div className="mz-stage">
        <img className="mz-still" src={bg(screen === 'title' ? 'garden-path' : 'garden')} alt="" draggable={false} />
        {screen === 'title' && <Title onStart={() => setScreen('levels')} />}
        {screen === 'levels' && <Levels childId={child.id} onPick={start} />}
        {screen === 'play' && (
          <Play
            key={`${level}-${attempt}`}
            level={level}
            soundOn={soundOn}
            onAgain={() => setAttempt((a) => a + 1)}
            onNext={() => start(level + 1)}
            onLevels={() => setScreen('levels')}
          />
        )}
        {screen !== 'play' && (
          <div className="mz-top">
            <ImageButton name="icon-home" label={screen === 'title' ? 'Về danh sách trò chơi' : 'Quay lại'} width="clamp(44px, 9cqh, 64px)" onClick={() => (screen === 'levels' ? setScreen('title') : nav('/games'))} />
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
  const musicOn = useMascotMazeProgress((s) => s.musicOn);
  const setMusic = useMascotMazeProgress((s) => s.setMusic);
  return (
    <button type="button" className="mz-imgbtn" aria-pressed={musicOn} aria-label={musicOn ? 'Tắt nhạc' : 'Bật nhạc'} onClick={() => setMusic(!musicOn)} style={{ width: 'clamp(40px, 8cqh, 56px)' }}>
      <Img name={musicOn ? 'sound-on' : 'sound-off'} />
    </button>
  );
}

function Title({ onStart }: { onStart: () => void }) {
  const vp = useViewport();
  return (
    <div className="mz-screen">
      <Ribbon width="min(92cqw, 600px, 56cqh)">MÊ CUNG BÁNH BAO</Ribbon>
      <p className="mz-saying">Kéo bạn Bánh Bao theo đường đi để về nhà nhé!</p>
      <Hero pose="celebrate" size={Math.round(Math.min(vp.h * 0.42, vp.w * 0.7, 360))} className="bob" />
      <ImageButton name="btn-start" label="Bắt đầu" width="min(62cqw, 340px, 38cqh)" onClick={onStart} />
    </div>
  );
}

function Levels({ childId, onPick }: { childId: string; onPick: (n: number) => void }) {
  const best = useMascotMazeProgress((s) => s.best[childId]);
  return (
    <div className="mz-screen mm-levels-screen">
      <Ribbon width="min(86cqw, 520px, 40cqh)">CHỌN MÀN CHƠI</Ribbon>
      <div className="mm-tiers">
        {TIERS.map((t) => (
          <section key={t.id} className="mm-tier" aria-label={`Mức ${t.name}`}>
            <h2><b>{t.name}</b><span>{t.blurb}</span></h2>
            <div className="mm-levels" role="group" aria-label={`Các màn mức ${t.name}`}>
              {levelsOfTier(t.id).map((l) => {
                const open = levelUnlocked(best, l.n);
                const stars = best?.[l.n] ?? 0;
                return (
                  <button key={l.n} type="button" className={`mz-level ${open ? '' : 'locked'}`} disabled={!open} onClick={() => onPick(l.n)} aria-label={open ? `Màn ${l.n}${stars ? `, ${stars} sao` : ''}` : `Màn ${l.n} (chưa mở)`}>
                    <img src={mapThumb(l.n)} alt="" draggable={false} />
                    <span className="num">{l.n}</span>
                    {!open && <Img name="lock" className="lock" />}
                    <Stars n={stars} />
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

function Play({ level, soundOn, onAgain, onNext, onLevels }: { level: number; soundOn: boolean; onAgain: () => void; onNext: () => void; onLevels: () => void }) {
  const child = useProfileStore(selectActiveChild)!;
  const coins = useBalance(child.id);
  const { say, silence, childName } = useCompanion();
  const complete = useMascotMazeProgress((s) => s.complete);
  const musicOn = useMascotMazeProgress((s) => s.musicOn);
  const setMusic = useMascotMazeProgress((s) => s.setMusic);
  const vp = useViewport();
  const total = useMemo(() => getLevelMap(level).stars.length, [level]);
  const [found, setFound] = useState(0);
  const [hints, setHints] = useState(HINTS);
  const [hintOn, setHintOn] = useState(false);
  const [phase, setPhase] = useState<'play' | 'home' | 'done'>('play');
  const [gain, setGain] = useState<number | null>(null);
  const roundId = useRef(newId());
  const nameRef = useRef(childName);
  nameRef.current = childName;
  const sfx = (name: Sfx, pitch = 0) => { if (soundOn) mascotMazeAudio.sfx(name, pitch); };
  const stars = ratingOf(found, total);

  useEffect(() => { say(`Mình cùng đi về nhà nhé! Nhớ nhặt các ngôi sao nữa nha!`); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => silence, [silence]);
  useEffect(() => {
    if (!hintOn) return;
    const t = setTimeout(() => setHintOn(false), 3500);
    return () => clearTimeout(t);
  }, [hintOn]);

  // home: the door opens and the mascot cheers; then the results
  useEffect(() => {
    if (phase !== 'home') return;
    sfx('door');
    confettiRain();
    const praise = CHUC_MUNG[Math.floor(Math.random() * CHUC_MUNG.length)].replaceAll('{name}', nameRef.current);
    say(praise);
    const t = setTimeout(() => setPhase('done'), 2200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
  useEffect(() => {
    if (phase !== 'done') return;
    sfx('finish');
    complete(child.id, level, stars);
    setGain(recordMiniGameRound({ childId: child.id, gameId: 'mascot-maze', roundId: roundId.current, mistakes: 3 - stars }).coins);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // the picture gets as much of the screen as it can
  const width = Math.floor(Math.min(vp.w, vp.h / ASPECT));
  const hasNext = level < LEVELS.length;
  return (
    <div className="mm-play">
      <div className="mm-boardwrap">
        <Board
          level={level}
          width={width}
          hint={hintOn}
          locked={phase !== 'play'}
          soundOn={soundOn && musicOn}
          onStep={(p) => sfx('squish', p)}
          onBump={() => sfx('bump')}
          onStar={(_, n) => { setFound(n); sfx('star', (n - 1) * 3); if (n === 1) say('Ôi, ngôi sao lấp lánh!'); if (n === total) say('Giỏi quá! Bé nhặt đủ các ngôi sao rồi!'); }}
          onArrive={() => setPhase('home')}
          onFirstMove={() => sfx('pop')}
          onHome={onLevels}
          onRestart={() => { sfx('pop'); onAgain(); }}
          onSound={() => setMusic(!musicOn)}
        />
      </div>
      <div className="mm-hud" role="status">
        <img src="/assets/maze/sprites/star.webp" alt="" draggable={false} />
        <b>{found}/{total}</b>
      </div>
      <div className="mm-coins"><CoinBadge amount={coins} /></div>
      <button type="button" className="mz-imgbtn mz-hint mm-bulb" aria-label={`Gợi ý, còn ${hints} lần`} disabled={hints === 0 || phase !== 'play'} onClick={() => { setHints((h) => h - 1); setHintOn(true); sfx('pop'); }}>
        <Img name="icon-bulb" />
        <span className="badge">{hints}</span>
      </button>

      {phase === 'done' && (
        <div className="mm-done" role="dialog" aria-label={`Hoàn thành màn ${level}`}>
          <Ribbon width="min(86cqw, 480px, 44cqh)">{`VỀ NHÀ RỒI!`}</Ribbon>
          <section className="mz-card done">
            <Stars n={stars} cls="big" />
            <p className="say">Bạn Bánh Bao đã về nhà!<br />Nhặt được {found}/{total} ngôi sao</p>
            {gain !== null && <p className="subtitle" style={{ margin: 0, fontWeight: 800 }}>{gain > 0 ? `Bé nhận được +${gain} xu` : 'Hôm nay bé đã nhận đủ xu cho trò chơi này rồi'}</p>}
            <Hero pose="celebrate" size={Math.round(Math.min(vp.h * 0.26, 200))} className="bob" />
          </section>
          <div className="row-wrap" style={{ gap: 12 }}>
            <ImageButton name="btn-replay" label="Chơi lại" width="min(40cqw, 230px, 26cqh)" onClick={onAgain} />
            {hasNext ? <ImageButton name="btn-next" label="Màn tiếp theo" width="min(44cqw, 250px, 26cqh)" onClick={onNext} /> : <ImageButton name="btn-other" label="Màn khác" width="min(44cqw, 250px, 26cqh)" onClick={onLevels} />}
          </div>
        </div>
      )}
      <span className="mm-tier-badge" aria-hidden>{`Màn ${level} · ${tierOf(level).name}`}</span>
    </div>
  );
}
