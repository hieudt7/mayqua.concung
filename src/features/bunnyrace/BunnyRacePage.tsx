import { useEffect, useReducer, useRef, useState, type CSSProperties, type ImgHTMLAttributes } from 'react';
import { useNavigate } from 'react-router-dom';
import { CoinBadge } from '@/shared/components/ui';
import { FitBox } from '@/shared/components/FitBox';
import { confettiRain } from '@/shared/fx/fx';
import { selectActiveChild, selectRegion, useProfileStore } from '@/features/onboarding/profileStore';
import { useBalance } from '@/features/economy/economyStore';
import { useCompanion } from '@/features/companion/CompanionProvider';
import { lineFor } from '@/features/companion/lines';
import { encouragement } from '@/features/companion/coach';
import { QuestionRenderer } from '@/features/learning/engine/QuestionRenderer';
import { validateAnswer, type Response } from '@/features/learning/engine/AnswerValidator';
import { recordMiniGameRound } from '@/features/learning/services/learningService';
import { uiSrc } from '@/shared/lib/assets';
import { AGE_BANDS, RACE_LENGTH, STARS, pickRaceQuestions, raceReducer, startRace, type AgeId, type Phase, type RaceState } from './race';
import { FAR_PROPS, NEAR_PROPS, OBSTACLES, PATTERN_LENGTH, bg, poseFactor, poseRatio, poseStrip, sprite, type Pose, type Prop } from './assets';
import { ACCESSORIES, accessoryById, pickReward, useRaceRewards, wornSlot, type Accessory } from './rewards';
import { raceAudio, type Sfx } from './audio';
import './bunnyRace.css';

/** How long each animated phase lasts before the page tells the race it is over. */
const RUN_MS = 2600;
const FIRST_RUN_MS = 3200;
const JUMP_MS = 1500;
const TRIP_MS = 1500;
const GOAL_MS = 3400;
const newRoundId = () => globalThis.crypto?.randomUUID?.() ?? `r-${Date.now()}-${Math.random().toString(16).slice(2)}`;

/**
 * One pose of the bunny: a strip of 8 frames played with CSS steps(). `once` stops on the last frame. `size` is the height
 * of the running pose; the other poses are sized from it, so the bunny keeps its size when the pose changes.
 */
function Bunny({ pose, size, once = false, dur }: { pose: Pose; size: string; once?: boolean; dur?: string }) {
  const f = poseFactor(pose);
  const style = { height: `calc(${size} * ${f})`, width: `calc(${size} * ${f * poseRatio(pose)})`, backgroundImage: `url(${poseStrip(pose)})`, ...(dur ? { '--dur': dur } : {}) } as CSSProperties;
  return <div key={pose} className={`br-strip ${once ? 'once' : 'loop'}`} style={style} role="img" aria-label="Thỏ con" />;
}

const Img = ({ name, ...rest }: { name: string } & ImgHTMLAttributes<HTMLImageElement>) => <img src={sprite(name)} alt="" draggable={false} {...rest} />;

function ImageButton({ name, label, width, onClick }: { name: string; label: string; width: string; onClick: () => void }) {
  return (
    <button type="button" className="br-imgbtn" aria-label={label} onClick={onClick} style={{ width }}>
      <Img name={name} />
    </button>
  );
}

/** Scenery that slides by with the track: two copies of one repeat of the pattern, moved by exactly one repeat. */
function Props({ list, layer }: { list: Prop[]; layer: 'far' | 'near' }) {
  return (
    <div className={`br-props ${layer}`} aria-hidden style={{ '--period': `${PATTERN_LENGTH}cqh` } as CSSProperties}>
      {[0, 1].flatMap((copy) => list.map((p, i) => <Img key={`${copy}-${i}`} name={p.sprite} style={{ left: `${p.x + copy * PATTERN_LENGTH}cqh`, height: `${p.h}cqh` }} />))}
    </div>
  );
}

/** Where each thing is worn on the standing bunny (percent of its picture). */
const WEAR: Record<Accessory['slot'], { left: number; top: number; width: number } | null> = {
  cap: { left: 17, top: 19, width: 66 },
  bow: { left: 58, top: 27, width: 34 },
  crown: { left: 30, top: 12, width: 44 },
  clip: { left: 58, top: 29, width: 28 },
  shirt: { left: 14, top: 57, width: 72 },
  prize: null,
};

/** The standing bunny with what the child chose to wear. */
function DressedBunny({ childId, height }: { childId: string; height: string }) {
  const worn = useRaceRewards((s) => s.worn[childId]);
  const items = [worn?.shirt, worn?.head].map((id) => (id ? accessoryById(id) : undefined)).filter((a): a is Accessory => !!a);
  return (
    <div className="br-dressed" style={{ height }}>
      <Img name="mascot-front" style={{ height: '100%' }} />
      {items.map((a) => {
        const w = WEAR[a.slot]!;
        return <Img key={a.id} name={a.sprite} className="worn" style={{ left: `${w.left}%`, top: `${w.top}%`, width: `${w.width}%` }} />;
      })}
    </div>
  );
}

type Screen = 'title' | 'age' | 'collection' | 'race';

export default function BunnyRacePage() {
  const nav = useNavigate();
  const [screen, setScreen] = useState<Screen>('title');
  const [age, setAge] = useState<AgeId>('4-5');
  const [round, setRound] = useState(0);
  const child = useProfileStore(selectActiveChild)!;
  const soundOn = useProfileStore((s) => s.settings.soundOn);
  const coins = useBalance(child.id);
  const musicOn = useRaceRewards((s) => s.musicOn);
  const [tapped, setTapped] = useState(false); // browsers start audio only after a tap
  const leave = () => nav('/games');

  const wantMusic = soundOn && musicOn && tapped;
  useEffect(() => {
    if (wantMusic) raceAudio.startMusic();
    else raceAudio.stopMusic();
  }, [wantMusic]);
  useEffect(() => () => raceAudio.stopMusic(), []);

  return (
    <main className="br-root" onPointerDownCapture={() => { if (!tapped) { raceAudio.unlock(); setTapped(true); } }}>
      <div className="br-stage">
        {screen !== 'race' && <img className="br-still" src={bg('stadium-view')} alt="" draggable={false} />}
        {screen === 'title' && (
          <div className="br-screen">
            <img src={sprite('logo')} alt="Thỏ con vượt chướng ngại vật" draggable={false} style={{ width: 'min(92cqw, 620px, 100cqh)' }} />
            <ImageButton name="btn-start" label="Bắt đầu" width="min(62cqw, 340px, 40cqh)" onClick={() => setScreen('age')} />
            <ImageButton name="ribbon-collection" label="Bộ sưu tập" width="min(50cqw, 240px, 34cqh)" onClick={() => setScreen('collection')} />
          </div>
        )}
        {screen === 'age' && (
          <div className="br-screen">
            <Img name="ribbon-age" alt="" style={{ width: 'min(86cqw, 460px, 48cqh)' }} />
            <div className="br-age" role="radiogroup" aria-label="Chọn độ tuổi">
              {AGE_BANDS.map((a) => (
                <button key={a.id} type="button" role="radio" aria-checked={age === a.id} style={{ background: a.color }} onClick={() => setAge(a.id)}>
                  <Bunny pose="idle" size="min(16cqh, 22cqw)" dur="2.4s" />
                  <b>{a.label}</b>
                  <small>{a.blurb}</small>
                </button>
              ))}
            </div>
            <ImageButton name="btn-confirm" label="Xác nhận" width="min(56cqw, 300px, 36cqh)" onClick={() => { setRound((r) => r + 1); setScreen('race'); }} />
          </div>
        )}
        {screen === 'collection' && <Collection childId={child.id} />}
        {screen === 'race' && <Race key={round} age={age} soundOn={soundOn} onAgain={() => setRound((r) => r + 1)} onLeave={leave} />}
        {screen !== 'race' && (
          <div className="br-top">
            <ImageButton name="icon-home" label={screen === 'title' ? 'Về danh sách trò chơi' : 'Quay lại'} width="clamp(44px, 9cqh, 64px)" onClick={screen === 'title' ? leave : () => setScreen('title')} />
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
  const musicOn = useRaceRewards((s) => s.musicOn);
  const setMusic = useRaceRewards((s) => s.setMusic);
  return (
    <button type="button" className={`br-imgbtn br-music ${musicOn ? '' : 'off'}`} aria-pressed={musicOn} aria-label={musicOn ? 'Tắt nhạc' : 'Bật nhạc'} onClick={() => setMusic(!musicOn)} style={{ width: 'clamp(40px, 8cqh, 56px)' }}>
      <Img name="icon-sound" />
    </button>
  );
}

function Collection({ childId }: { childId: string }) {
  const owned = useRaceRewards((s) => s.owned[childId]) ?? [];
  const worn = useRaceRewards((s) => s.worn[childId]) ?? {};
  const toggleWear = useRaceRewards((s) => s.toggleWear);
  return (
    <div className="br-screen br-collection">
      <Img name="ribbon-collection" style={{ width: 'min(70cqw, 360px, 40cqh)' }} />
      <p className="subtitle" style={{ margin: 0, fontWeight: 800 }}>Bé có {owned.length}/{ACCESSORIES.length} món. Chạm vào món đồ để mặc cho thỏ!</p>
      <div className="br-coll-body">
        <DressedBunny childId={childId} height="min(52cqh, 60cqw)" />
        <div className="br-grid" role="list">
          {ACCESSORIES.map((a) => {
            const has = owned.includes(a.id);
            const on = worn[wornSlot(a) ?? 'head'] === a.id && wornSlot(a) !== null;
            return (
              <button key={a.id} type="button" role="listitem" className={`br-tile ${has ? '' : 'locked'}`} disabled={!has || wornSlot(a) === null} aria-pressed={has && wornSlot(a) !== null ? on : undefined} aria-label={has ? a.label : 'Chưa có'} onClick={() => toggleWear(childId, a.id)}>
                <Img name={a.sprite} />
                {has && on && <span className="tick" aria-hidden>✓</span>}
                {!has && <span className="q" aria-hidden>?</span>}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Race({ age, soundOn, onAgain, onLeave }: { age: AgeId; soundOn: boolean; onAgain: () => void; onLeave: () => void }) {
  const child = useProfileStore(selectActiveChild)!;
  const coins = useBalance(child.id);
  const { say, silence, childName } = useCompanion();
  const region = useProfileStore(selectRegion);
  const [race, dispatch] = useReducer(raceReducer, age, (a) => startRace(pickRaceQuestions(a, Math.random, undefined, RACE_LENGTH, region)));
  const { phase, index, questions } = race;
  const q = questions[index];
  const [gain, setGain] = useState<number | null>(null);
  const roundId = useRef(newRoundId());
  const sayRef = useRef(say);
  sayRef.current = say;
  const nameRef = useRef(childName);
  nameRef.current = childName;
  const sfx = (name: Sfx) => { if (soundOn) raceAudio.sfx(name); };

  // the bunny waits on the start line for a moment, then runs
  useEffect(() => {
    const t = setTimeout(() => dispatch({ type: 'start' }), 900);
    return () => clearTimeout(t);
  }, []);
  // each animated phase ends by itself
  useEffect(() => {
    const next: Partial<Record<Phase, [number, Parameters<typeof dispatch>[0]]>> = {
      run: [index === 0 ? FIRST_RUN_MS : RUN_MS, { type: 'arrive' }],
      jump: [JUMP_MS, { type: 'landed' }],
      trip: [TRIP_MS, { type: 'tripped' }],
      goal: [GOAL_MS, { type: 'goal' }],
    };
    const step = next[phase];
    if (!step) return;
    const t = setTimeout(() => dispatch(step[1]), step[0]);
    return () => clearTimeout(t);
  }, [phase, index]);
  // the question is read aloud when it appears (and again when it comes back after a stumble)
  const qid = q?.id;
  useEffect(() => {
    if (phase === 'ask' && q) sayRef.current(q.voicePrompt, 'QUESTION_START');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, qid]);
  useEffect(() => silence, [silence]);
  // sounds and confetti for what the bunny does
  useEffect(() => {
    if (phase === 'jump') { sfx('jump'); setTimeout(() => sfx('correct'), 250); }
    if (phase === 'trip') sfx('trip');
    if (phase === 'goal') { sfx('finish'); confettiRain(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
  // the (small, capped) coin reward for the round, paid once
  useEffect(() => {
    if (phase !== 'done') return;
    setGain(recordMiniGameRound({ childId: child.id, gameId: 'bunny-race', roundId: roundId.current, mistakes: race.mistakes }).coins);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const onSubmit = (r: Response) => {
    const correct = validateAnswer(q, r);
    dispatch({ type: 'answer', correct });
    say(correct ? (lineFor('ANSWER_CORRECT', nameRef.current) ?? 'Giỏi quá!') : encouragement(nameRef.current), correct ? 'ANSWER_CORRECT' : 'ANSWER_WRONG');
  };

  const running = phase === 'run' || phase === 'jump' || phase === 'goal';
  const answered = index + (phase === 'jump' || phase === 'goal' || phase === 'done' ? 1 : 0);
  const obstacle = OBSTACLES[index % OBSTACLES.length];
  const showObstacle = phase === 'run' || phase === 'ask' || phase === 'jump' || phase === 'trip';
  const runMs = index === 0 ? FIRST_RUN_MS : RUN_MS;

  if (phase === 'done') return <Result race={race} coins={coins} gain={gain} soundOn={soundOn} onAgain={onAgain} onLeave={onLeave} />;

  return (
    <div className={`br-world ${running ? 'br-running' : ''}`} style={{ position: 'absolute', inset: 0, '--run': `${runMs}ms`, '--goal': `${GOAL_MS}ms` } as CSSProperties}>
      <div className="br-scroll" aria-hidden>
        {[0, 1, 2, 3].map((i) => <img key={i} src={bg('stadium-side')} alt="" draggable={false} />)}
      </div>
      <Props list={FAR_PROPS} layer="far" />
      <Props list={NEAR_PROPS} layer="near" />

      {index === 0 && (phase === 'ready' || phase === 'run') && <Img name="start-arch" className={`br-arch start ${phase === 'run' ? 'leaving' : ''}`} style={{ height: '38cqh' }} />}
      {showObstacle && (
        <div key={index} className={`br-obstacle ${phase === 'run' ? 'in' : phase === 'jump' ? 'out' : ''}`}>
          <Img name={obstacle.sprite} style={{ height: `${obstacle.height}cqh` }} />
          <Img name="qsign" style={{ height: '24cqh' }} />
        </div>
      )}
      {phase === 'goal' && <Img name="finish-arch" className="br-arch finish" style={{ height: '46cqh' }} />}

      {phase !== 'ask' && (
        <div className="br-bunny">
          <div className={phase === 'jump' ? 'br-hop' : phase === 'trip' ? 'br-stumble' : phase === 'goal' ? 'br-dash' : undefined}>
            {phase === 'jump' ? <Bunny pose="jump" size="36cqh" once dur={`${JUMP_MS}ms`} />
              : phase === 'trip' ? <Bunny pose="trip" size="36cqh" once dur={`${TRIP_MS}ms`} />
              : phase === 'ready' ? <Bunny pose="idle" size="36cqh" dur="2s" />
              : <Bunny pose={phase === 'goal' ? 'sprint' : 'run'} size="36cqh" dur="0.7s" />}
          </div>
        </div>
      )}
      {phase === 'jump' && <div className="br-pillrow"><div className="br-pill" role="status">Đúng rồi! ⭐</div></div>}
      {phase === 'trip' && <div className="br-pillrow"><div className="br-pill oops" role="status">Úi, chưa đúng rồi!</div></div>}

      {phase === 'goal' && (
        <div className="br-finishfade" aria-hidden>
          <img className="br-still" src={bg('finish')} alt="" draggable={false} />
          <div className="br-finishrow"><Img name="mascot-finish" style={{ height: '56cqh' }} /></div>
        </div>
      )}

      <div className="br-top">
        <ImageButton name="icon-home" label="Về danh sách trò chơi" width="clamp(44px, 9cqh, 64px)" onClick={onLeave} />
        <div className="br-track" role="progressbar" aria-label="Tiến độ cuộc đua" aria-valuemin={0} aria-valuemax={RACE_LENGTH} aria-valuenow={answered}>
          <Img name="track" className="bar" />
          <Img name="track-bunny" className="head" style={{ left: `${(answered / RACE_LENGTH) * 88}%` }} />
        </div>
        <MusicButton />
        <CoinBadge amount={coins} />
      </div>

      {phase === 'ask' && q && (
        <>
          <section className="br-ask" aria-label={`Câu ${index + 1} trên ${questions.length}`}>
            <div className="br-ribbon">Câu {index + 1} / {questions.length}</div>
            <div className="br-card">
              <button type="button" className="snd" aria-label="Nghe lại câu hỏi" onClick={() => say(q.voicePrompt, 'QUESTION_START')}><Img name="sound" /></button>
              <h1 style={{ fontSize: 'clamp(18px, 4.2vh, 34px)', fontWeight: 800, textAlign: 'center', margin: '0 0 6px', color: '#6b4a5e' }}>{q.prompt}</h1>
              {race.missed && <p className="br-hint" role="note">💡 {q.hints[0] ?? 'Bé thử lại nhé!'}</p>}
              <FitBox>
                <div key={`${q.id}-${race.mistakes}`} style={{ width: '100%' }}>
                  <QuestionRenderer question={q} locked={false} onSubmit={onSubmit} />
                </div>
              </FitBox>
            </div>
          </section>
          <div className="br-peek"><Bunny pose={race.missed ? 'sad' : 'idle'} size="28cqh" dur="2.4s" /></div>
        </>
      )}
    </div>
  );
}

function Result({ race, coins, gain, soundOn, onAgain, onLeave }: { race: RaceState; coins: number; gain: number | null; soundOn: boolean; onAgain: () => void; onLeave: () => void }) {
  const child = useProfileStore(selectActiveChild)!;
  const owned = useRaceRewards((s) => s.owned[child.id]);
  const add = useRaceRewards((s) => s.add);
  // what this race gives: decided once, when the result appears (nothing new once the collection is complete)
  const prize = useRef<Accessory | null | undefined>(undefined);
  if (prize.current === undefined) prize.current = pickReward(owned ?? []);
  const [step, setStep] = useState<'stars' | 'prize'>('stars');
  const [claimed, setClaimed] = useState(false);

  useEffect(() => {
    if (step !== 'prize' || !prize.current) return;
    add(child.id, prize.current.id);
    if (soundOn) raceAudio.sfx('reward');
    confettiRain();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const endButtons = (
    <div className="row-wrap" style={{ gap: 14 }}>
      <ImageButton name="btn-replay" label="Chơi lại" width="min(44cqw, 260px, 32cqh)" onClick={onAgain} />
      <ImageButton name="btn-other" label="Chọn màn khác" width="min(44cqw, 280px, 34cqh)" onClick={onLeave} />
    </div>
  );
  return (
    <>
      <img className="br-still" src={bg('finish')} alt="" draggable={false} />
      {step === 'stars' ? (
        <div className="br-screen br-result">
          <Img name="mascot-trophy" className="trophy" style={{ height: 'min(34cqh, 40cqw)' }} />
          <div className="br-panel" style={{ minWidth: 'min(90cqw, 420px)' }}>
            <h1 className="title" style={{ margin: 0 }}>Về đích!</h1>
            <div className="br-stars" aria-label={`${STARS} sao`}>
              {Array.from({ length: STARS }, (_, n) => <img key={n} className="pop" src={uiSrc('rewards/gold-star')} alt="" style={{ animationDelay: `${(n + 1) * 140}ms` }} />)}
            </div>
            <p className="subtitle" style={{ margin: 0 }}>Hoàn thành {race.questions.length} câu hỏi!</p>
            <p className="subtitle" style={{ margin: 0 }}>Đúng ngay lần đầu: {race.firstTry}/{race.questions.length} câu</p>
            {gain !== null && <p className="subtitle" style={{ margin: 0, fontWeight: 800 }}>{gain > 0 ? `Bé nhận được +${gain} xu` : 'Hôm nay bé đã nhận đủ xu cho trò chơi này rồi'}</p>}
          </div>
          {prize.current ? <ImageButton name="btn-continue" label="Tiếp tục" width="min(50cqw, 280px, 32cqh)" onClick={() => setStep('prize')} /> : endButtons}
        </div>
      ) : (
        <div className="br-screen br-result">
          <Img name="ribbon-reward" style={{ width: 'min(70cqw, 360px, 36cqh)' }} />
          <div className="br-panel br-prize">
            <div className="br-rays" aria-hidden />
            <span className="new" aria-hidden>MỚI</span>
            <Img name={prize.current!.sprite} className="pop" style={{ height: 'min(26cqh, 40cqw)' }} />
            <b style={{ fontSize: 'clamp(18px, 4cqh, 28px)' }}>{prize.current!.label}</b>
          </div>
          {claimed ? endButtons : <ImageButton name="btn-claim" label="Nhận ngay" width="min(50cqw, 280px, 32cqh)" onClick={() => setClaimed(true)} />}
        </div>
      )}
      <div className="br-top">
        <ImageButton name="icon-home" label="Về danh sách trò chơi" width="clamp(44px, 9cqh, 64px)" onClick={onLeave} />
        <span style={{ flex: 1 }} />
        <MusicButton />
        <CoinBadge amount={coins} delay={600} />
      </div>
    </>
  );
}
