import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { BackButton, CoinBadge, CountUp, IconButton, Page } from '@/shared/components/ui';
import { Mascot } from '@/features/companion/components/Mascot';
import { useCompanion } from '@/features/companion/CompanionProvider';
import { lineFor } from '@/features/companion/lines';
import { NEXT_QUESTION, QUESTION_HOW, encouragement, roundIntro } from '@/features/companion/coach';
import { selectActiveChild, selectRegion, useProfileStore } from '@/features/onboarding/profileStore';
import { useBalance } from '@/features/economy/economyStore';
import { uiSrc } from '@/shared/lib/assets';
import { allQuestions } from './questionBank';
import { questionsForRegion } from './content/regional';
import { planSession } from './engine/sessionPlanner';
import { completedAll, currentQuestion, next, retry, startSession, submit, type SessionState } from './engine/SessionController';
import type { Response } from './engine/AnswerValidator';
import { QuestionRenderer } from './engine/QuestionRenderer';
import { getLearning } from './services/learningStore';
import { recordQuestionResult, recordSessionComplete } from './services/learningService';
import { SUBJECT_ROUTES } from './subjects';
import { SESSION_LENGTH } from './engine/rewardRules';
import { useViewport } from '@/shared/hooks/useViewport';
import { FitBox } from '@/shared/components/FitBox';
import { celebrateAt, centerOf, confettiRain, flyCoins, ring, shake } from '@/shared/fx/fx';
import { SPEECH } from '@/features/companion/speech';

/** Question types whose how-to was already read this page load. */
const introduced = new Set<string>();
const PRESS_CONTINUE = SPEECH.learning.pressContinue;
const newSessionId = () => globalThis.crypto?.randomUUID?.() ?? `s-${Date.now()}-${Math.random().toString(16).slice(2)}`;

export default function PlayPage() {
  const { subject = '', skillId = 'auto' } = useParams();
  const cfg = SUBJECT_ROUTES[subject];
  if (!cfg || (skillId !== 'auto' && !cfg.skills.some((s) => s.id === skillId))) return <Navigate to="/learning" replace />;
  return <Session key={`${subject}/${skillId}`} subjectKey={subject} skillId={skillId === 'auto' ? undefined : skillId} />;
}

/** Fires the end-of-session celebration once when the summary appears. */
function SummaryFx({ stars }: { stars: number }) {
  useEffect(() => {
    confettiRain();
    const t = setTimeout(() => celebrateAt(window.innerWidth / 2, window.innerHeight * 0.38), 500 + stars * 120);
    return () => clearTimeout(t);
  }, [stars]);
  return null;
}

function Session({ subjectKey, skillId }: { subjectKey: string; skillId?: string }) {
  const nav = useNavigate();
  const cfg = SUBJECT_ROUTES[subjectKey];
  const child = useProfileStore(selectActiveChild)!;
  const region = useProfileStore(selectRegion);
  const bank = useMemo(() => questionsForRegion(allQuestions, region), [region]);
  const coins = useBalance(child.id);
  const { mascot, sprite, state, emit, say, silence, childName } = useCompanion();
  const [round, setRound] = useState(0);
  const [session, setSession] = useState<SessionState>(() => startSession(newSessionId(), planSession({ questions: bank, subject: cfg.subject, skillId, learning: getLearning(child.id) })));
  const [earned, setEarned] = useState(0);
  const [lastGain, setLastGain] = useState(0);
  const vp = useViewport();
  const headMascot = Math.round(Math.max(64, Math.min(vp.short ? 84 : 130, vp.w * 0.22)));
  const q = currentQuestion(session);
  // The button the child last pressed: effects (burst, ring, shake) are anchored on it.
  const lastTap = useRef<HTMLElement | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  // Development only: lets browser tests read which question is on screen.
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__currentQuestion = q;

  // Read each question aloud when it appears. `say` is read through a ref so the effect only re-runs for a new question;
  // the cleanup silences speech, and because there is no "already spoken" guard, React StrictMode's dev-only
  // mount→unmount→mount cycle simply speaks again instead of staying silent.
  const sayRef = useRef(say);
  sayRef.current = say;
  const qid = q?.id;
  const nameRef = useRef(childName);
  nameRef.current = childName;
  const indexRef = useRef(session.index);
  indexRef.current = session.index;
  useEffect(() => {
    const cur = qid ? bank.find((x) => x.id === qid) : undefined;
    if (cur) {
      // lead-in for later questions, and how to play the first time this kind of question shows up
      const lead = indexRef.current > 0 ? roundIntro(NEXT_QUESTION, nameRef.current) : '';
      const how = introduced.has(cur.type) ? '' : QUESTION_HOW[cur.type];
      setTimeout(() => introduced.add(cur.type), 1500); // later, so StrictMode's dev double-run still reads it
      sayRef.current([lead, cur.voicePrompt, how].filter(Boolean).join(' '), 'QUESTION_START');
    }
    return silence;
  }, [qid, session.id, silence, bank]);

  const finishIfDone = useCallback(
    (s: SessionState) => {
      if (s.phase !== 'done') return;
      const r = recordSessionComplete({ childId: child.id, sessionId: s.id, completedAll: completedAll(s) });
      setEarned((e) => e + r.coins);
      setLastGain(r.coins);
      emit('LEARNING_SESSION_DONE');
    },
    [child.id, emit],
  );

  const onSubmit = (r: Response) => {
    const prev = session;
    const s = submit(prev, r);
    setSession(s);
    if (s.phase === 'right' || s.phase === 'revealed') {
      const result = s.results[s.results.length - 1];
      const reward = recordQuestionResult({ childId: child.id, sessionId: s.id, result });
      setEarned((e) => e + reward.coins);
      setLastGain(reward.coins);
      if (s.phase === 'right') {
        // praise, then read the answer and tell the child what to press (the button glows in the popup)
        say(`${lineFor('ANSWER_CORRECT', childName) ?? SPEECH.learning.correctFallback} ${currentQuestion(s)?.explanation ?? ''} ${PRESS_CONTINUE}`.trim(), 'ANSWER_CORRECT');
        const anchor = lastTap.current && lastTap.current.isConnected ? lastTap.current : stage.current;
        if (anchor) {
          const { x, y } = centerOf(anchor);
          if (lastTap.current) ring(lastTap.current, 'good');
          celebrateAt(x, y);
          flyCoins(x, y, reward.coins);
          if (result.outcome === 'first-try') confettiRain();
        }
      }
      else say(`${SPEECH.learning.wrongLead} ${currentQuestion(s)?.explanation ?? ''} ${PRESS_CONTINUE}`, 'ANSWER_WRONG');
    } else if (s.phase === 'wrong') {
      say(encouragement(childName), 'ANSWER_WRONG');
      if (lastTap.current?.isConnected) {
        ring(lastTap.current, 'bad');
        shake(lastTap.current);
      }
    }
  };
  const goNext = () => {
    const s = next(session);
    setSession(s);
    setLastGain(0);
    finishIfDone(s);
  };
  const again = () => {
    const sid = newSessionId();
    setSession(startSession(sid, planSession({ questions: bank, subject: cfg.subject, skillId, learning: getLearning(child.id) })));
    setEarned(0);
    setLastGain(0);
    setRound((r) => r + 1);
    emit('QUESTION_START', { silent: true });
  };

  if (session.phase === 'done') {
    const firstTry = session.results.filter((r) => r.outcome === 'first-try').length;
    const stars = Math.max(1, Math.round((firstTry / Math.max(1, session.questions.length)) * 3));
    return (
      <Page bg={cfg.bg}>
        <div className="page-center" key={round}>
          <SummaryFx stars={stars} />
          <Mascot mascot={mascot} sprite="celebrate" size={Math.round(Math.max(90, Math.min(240, vp.h * 0.3)))} talking />
          <h1 className="title">Hoan hô {child.displayName}!</h1>
          <div aria-label={`${stars} sao`} style={{ display: 'flex', gap: 10 }}>
            {[1, 2, 3].map((n) => (
              <img key={n} className="pop" src={uiSrc(n <= stars ? 'rewards/gold-star' : 'rewards/silver-star')} alt="" width={Math.min(96, vp.w / 5)} height={Math.min(96, vp.w / 5)} style={{ opacity: n <= stars ? 1 : 0.45, animationDelay: `${n * 120}ms` }} />
            ))}
          </div>
          <p className="subtitle">Đúng ngay lần đầu: {firstTry}/{session.questions.length} câu</p>
          <CoinBadge amount={coins} delay={900} />
          <p className="subtitle">Bé nhận được +<CountUp value={earned} delay={500} duration={900} /> xu{lastGain > 0 ? ' (có thưởng hoàn thành!)' : ''}</p>
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', justifyContent: 'center' }}>
            <button type="button" className="btn big mint" onClick={again}>Chơi tiếp</button>
            <button type="button" className="btn big ghost" onClick={() => nav('/home')}>Về nhà</button>
          </div>
        </div>
      </Page>
    );
  }

  if (!q) {
    return (
      <Page bg={cfg.bg}>
        <div className="page-center"><p className="title">Chưa có bài phù hợp.</p><BackButton to="/learning" /></div>
      </Page>
    );
  }

  const locked = session.phase !== 'answering';
  return (
    <Page bg={cfg.bg} fit>
      <div className="topbar">
        <BackButton to={`/learning/${subjectKey}`} />
        <div className="dots" role="progressbar" aria-valuemin={0} aria-valuemax={SESSION_LENGTH} aria-valuenow={session.index} aria-label="Tiến độ phiên học">
          {session.questions.map((_, i) => (
            <span key={i} className={`dot ${i < session.index ? 'done' : i === session.index ? 'now' : ''}`}>{i < session.index ? '✓' : ''}</span>
          ))}
        </div>
        <CoinBadge amount={coins} delay={1000} />
      </div>

      <div className="page-center" style={{ maxWidth: 980, flex: '1 1 0', minHeight: 0, margin: '0 auto', alignItems: 'stretch', justifyContent: 'flex-start' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'clamp(8px, 2vw, 16px)', width: '100%', justifyContent: 'center', minWidth: 0, flex: '0 0 auto' }}>
          <Mascot mascot={mascot} sprite={sprite} size={headMascot} talking={state.activity === 'TALKING'} />
          <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, maxWidth: 640, minWidth: 0 }}>
            <h1 style={{ fontSize: 'clamp(18px, min(4vw, 4.6vh), 34px)', fontWeight: 800, flex: 1, minWidth: 0 }}>{q.prompt}</h1>
            <IconButton icon="replay" label="Nghe lại đề" onClick={() => say(q.voicePrompt, 'QUESTION_START')} />
          </div>
        </div>

        <FitBox>
        <div key={`${q.id}-${session.attempts}`} ref={stage} className={session.attempts === 0 ? 'q-in' : undefined} style={{ width: '100%' }} onPointerDownCapture={(e) => { const b = (e.target as HTMLElement).closest('button'); if (b) lastTap.current = b as HTMLElement; }}>
          <QuestionRenderer question={q} locked={locked} onSubmit={onSubmit} />
        </div>

        </FitBox>
      </div>
      {(session.phase === 'wrong' || session.phase === 'right' || session.phase === 'revealed') && (
        <div className="modal-backdrop">
        <div role="alertdialog" aria-modal="true" aria-labelledby="result-title" className={`sheet ${session.phase === 'wrong' ? 'bad' : session.phase === 'right' ? 'good' : 'reveal'}`}>
          <img className="badge" src={uiSrc(session.phase === 'right' ? 'rewards/gold-star' : session.phase === 'wrong' ? 'rewards/bronze-star' : 'rewards/silver-star')} alt="" />
          <h2 id="result-title">{session.phase === 'right' ? 'Giỏi quá!' : session.phase === 'wrong' ? 'Chưa đúng, bé thử lại nhé!' : 'Mình cùng xem đáp án nhé'}</h2>
          {session.phase !== 'wrong' && <p className="subtitle">{q.explanation}</p>}
          {session.phase !== 'wrong' && lastGain > 0 && <p className="gain">+{lastGain} xu</p>}
          <div className="row-wrap" style={{ gap: 12 }}>
            {session.phase === 'wrong' ? (
              <button type="button" className="btn mint nudge" autoFocus onClick={() => setSession(retry(session))}>Thử lại</button>
            ) : (
              <button type="button" className="btn big mint cta-glow" autoFocus onClick={goNext}>Tiếp tục</button>
            )}
          </div>
        </div>
        </div>
      )}
    </Page>
  );
}
