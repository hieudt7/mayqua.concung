import { createContext, useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mascot } from '@/features/companion/components/Mascot';
import { useCompanion } from '@/features/companion/CompanionProvider';
import { GAME_COACH, NEXT_ROUND, roundIntro } from '@/features/companion/coach';
import { selectActiveChild, useProfileStore } from '@/features/onboarding/profileStore';
import { useBalance } from '@/features/economy/economyStore';
import { useViewport } from '@/shared/hooks/useViewport';
import { CountUp } from '@/shared/components/ui';
import { uiSrc } from '@/shared/lib/assets';
import type { MiniGame } from '../components/MiniFrame';
import type { MiniDef } from '../registry';
import { DESIGN_H, DESIGN_W, KIT, type Box } from './layouts';

interface Stage { k: number; layout: (typeof KIT)[string]; toDesign: (clientX: number, clientY: number) => { x: number; y: number } }
const Ctx = createContext<Stage | null>(null);
/** Games whose how-to was already read this page load. */
const introduced = new Set<string>();
export const useStage = () => {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStage outside KitStage');
  return s;
};

/** Absolutely positioned box in design pixels (1920×1080). */
export function Abs({ b, style, children, ...rest }: { b: Box; style?: CSSProperties; children?: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return <div {...rest} style={{ position: 'absolute', left: b.x, top: b.y, width: b.w, height: b.h, ...style }}>{children}</div>;
}

const BTN_SRC = (role: string) => `/assets/kit/trace-letter/btn${role[0].toUpperCase()}${role.slice(1)}.svg`;
const BG_FALLBACK: Record<MiniDef['bg'], string> = {
  alphabet: '/assets/backgrounds/alphabet-1_background.png', night: '/assets/backgrounds/alphabet-2_background.png', clouds: '/assets/backgrounds/alphabet-3_background.png', beach: '/assets/backgrounds/alphabet-4_background.png',
  space: '/assets/backgrounds/math-background_1.png', math: '/assets/backgrounds/math-background_2.png', pier: '/assets/backgrounds/math-background_3.png', room: '/assets/backgrounds/math-background_4.png',
};

/** Shrinks Vietnamese text to the width the original English text occupied in the design. */
function fitFont(ctx: CanvasRenderingContext2D | null, text: string, family: string, weight: number, max: number, width: number): number {
  if (!ctx) return max;
  ctx.font = `${weight} 100px ${family}`;
  const w = ctx.measureText(text).width;
  return Math.min(max, (100 * width) / Math.max(w, 1));
}
function wrap(ctx: CanvasRenderingContext2D | null, text: string, font: string, maxW: number): string[] {
  if (!ctx) return [text];
  ctx.font = font;
  // balance two lines instead of leaving a one-word orphan
  const total = ctx.measureText(text).width;
  if (total > maxW && total <= maxW * 2) maxW = Math.max(total / 2 + ctx.measureText('mmm').width, total / 2) * 1.0;
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(t).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}

/**
 * The CraftPix preview design as a 1920×1080 stage: the extracted scene SVG (background, ribbon, score pill, static
 * frames) with live parts placed at the design's own coordinates, scaled uniformly to the screen (letterboxed).
 */
export function KitStage({ gameId, def, game, voicePrompt, children }: { gameId: string; def: MiniDef; game: MiniGame<unknown>; voicePrompt: string; children: ReactNode }) {
  const layout = KIT[gameId];
  const nav = useNavigate();
  const child = useProfileStore(selectActiveChild)!;
  const coins = useBalance(child.id);
  const { mascot, sprite, state, say, silence, childName } = useCompanion();
  const vp = useViewport();
  const root = useRef<HTMLDivElement>(null);
  const [showResult, setShowResult] = useState(false);
  const sayRef = useRef(say);
  sayRef.current = say;
  const ctx2d = useMemo(() => (typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d')), []);

  const k = Math.min(vp.w / DESIGN_W, vp.h / DESIGN_H);
  const left = (vp.w - DESIGN_W * k) / 2;
  const top = (vp.h - DESIGN_H * k) / 2;
  const stage = useMemo<Stage>(() => ({ k, layout, toDesign: (cx, cy) => ({ x: (cx - left) / k, y: (cy - top) / k }) }), [k, layout, left, top]);

  // Each new round: a short lead-in ("Màn mới nào!"), the prompt, and — the first time this game is opened — how to play.
  const nameRef = useRef(childName);
  nameRef.current = childName;
  const round = useRef({ id: '', n: 0 });
  const [banner, setBanner] = useState<string | null>(null);
  useEffect(() => {
    const id = game.key.split(':')[0];
    const restarted = round.current.id === id;
    if (!restarted) round.current = { id, n: round.current.n + 1 };
    const n = round.current.n;
    const lead = n > 1 ? roundIntro(restarted ? ['Mình chơi lại nhé!'] : NEXT_ROUND, nameRef.current) : '';
    const how = !introduced.has(gameId) ? GAME_COACH[gameId]?.how : '';
    setTimeout(() => introduced.add(gameId), 1500); // later, so StrictMode's dev double-run still reads it
    sayRef.current([lead, voicePrompt, how].filter(Boolean).join(' '), 'QUESTION_START');
    if (n > 1 && !restarted) {
      setBanner(`Màn ${n}`);
      const t = setTimeout(() => setBanner(null), 1100);
      return () => {
        clearTimeout(t);
        silence();
      };
    }
    return silence;
  }, [game.key, voicePrompt, silence, gameId]);
  useEffect(() => {
    if (!game.done) return setShowResult(false);
    const t = setTimeout(() => setShowResult(true), 1100);
    return () => clearTimeout(t);
  }, [game.done, game.key]);

  if (!layout) return <p>Missing kit layout for {gameId}</p>;
  const t = layout.text;
  const title = def.title.toLocaleUpperCase('vi');
  const titleFs = t.title ? fitFont(ctx2d, title, "'Baloo 2'", 800, Math.min(96, t.title.h * 1.35), t.title.w * 0.98) : 60;
  const subFs = Math.min(parseFloat(t.subtitle?.size ?? '30') || 30, 30);
  const subLines = t.subtitle ? wrap(ctx2d, def.instruction, `700 ${subFs}px 'Baloo 2'`, t.subtitle.w * 1.15) : [];
  const portraitPhone = vp.w < vp.h && Math.min(vp.w, vp.h) < 600;

  const press = (role: string) => {
    if (role === 'play') say(voicePrompt, 'QUESTION_START');
    else if (role === 'replay') game.restart();
    else if (role === 'next') game.next();
    else if (role === 'back') nav('/exercises');
    else nav('/home');
  };
  const LABEL: Record<string, string> = { play: 'Nghe đề', replay: 'Chơi lại màn này', next: 'Màn tiếp theo', back: 'Thoát', home: 'Về trang chủ' };

  return (
    <Ctx.Provider value={stage}>
      <div ref={root} role="main" style={{ position: 'fixed', inset: 0, overflow: 'hidden', background: `#cfe9ff url(${BG_FALLBACK[def.bg]}) center / cover` }}>
        <div style={{ position: 'absolute', left, top, width: DESIGN_W, height: DESIGN_H, transform: `scale(${k})`, transformOrigin: '0 0' }}>
          <img src={`/assets/kit/${gameId}/scene.svg`} alt="" draggable={false} style={{ position: 'absolute', inset: 0, width: DESIGN_W, height: DESIGN_H }} />

          {/* ribbon title, instruction and score: the design's text is outlined artwork, so it is re-typeset here */}
          <svg width={DESIGN_W} height={DESIGN_H} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} aria-hidden>
            {t.title && (
              <>
                <defs>
                  {/* the ribbon is curved: the design's title follows the same arc (centre ~22px higher than the ends) */}
                  <path id={`arc-${gameId}`} d={`M ${t.title.x - 30} ${t.title.y + t.title.h} Q ${t.title.x + t.title.w / 2} ${t.title.y + t.title.h - 44} ${t.title.x + t.title.w + 30} ${t.title.y + t.title.h}`} />
                </defs>
                <text fontFamily="'Baloo 2', sans-serif" fontWeight={800} fontSize={titleFs} fill="#fff" stroke="#ce76ca" strokeWidth={7} paintOrder="stroke" strokeLinejoin="round" letterSpacing={2} textAnchor="middle">
                  <textPath href={`#arc-${gameId}`} startOffset="50%">{title}</textPath>
                </text>
              </>
            )}
            {t.subtitle && subLines.map((l, i) => <text key={i} x={t.subtitle!.x + t.subtitle!.w / 2} y={t.subtitle!.y + subFs * 0.95 + i * subFs * 1.2} textAnchor="middle" fontFamily="'Baloo 2', sans-serif" fontWeight={700} fontSize={subFs} fill={t.subtitle!.fill ?? 'rgb(109,104,96)'}>{l}</text>)}
          </svg>
          {t.score && (
            <div id="coin-badge" role="status" aria-label={`${coins} xu`} style={{ position: 'absolute', left: t.score.x - 8, top: t.score.y, width: 170, height: t.score.h, display: 'flex', alignItems: 'center', color: '#fff', fontFamily: "'Anja Eliane', 'Baloo 2', sans-serif", fontSize: parseFloat(t.score.size ?? '63') * (String(coins).length > 3 ? 0.75 : 1), lineHeight: 1, letterSpacing: 2 }}>
              <CountUp value={coins} delay={1000} />
            </div>
          )}

          {children}

          {layout.mascot && (
            <Abs b={layout.mascot} style={{ display: 'grid', placeItems: 'end center', pointerEvents: 'none' }}>
              <Mascot mascot={mascot} sprite={sprite} size={Math.round(layout.mascot.h * 0.95)} talking={state.activity === 'TALKING'} />
            </Abs>
          )}

          {layout.buttons.map((b) => (
            <button key={b.role} type="button" aria-label={LABEL[b.role]} title={LABEL[b.role]} onClick={() => press(b.role)} className="kit-btn" style={{ position: 'absolute', left: b.x, top: b.y, width: b.w, height: b.h, padding: 0, border: 0, background: 'none' }}>
              <img src={BTN_SRC(b.role)} alt="" draggable={false} style={{ width: '100%', height: '100%', display: 'block' }} />
            </button>
          ))}
        </div>

        {banner && (
          <div key={banner} className="pop" role="status" style={{ position: 'absolute', left: '50%', top: '38%', transform: 'translate(-50%,-50%)', padding: '10px 36px', borderRadius: 999, background: '#fff', color: '#ce76ca', fontFamily: "'Baloo 2', sans-serif", fontWeight: 800, fontSize: 'clamp(28px, 7vmin, 72px)', boxShadow: '0 8px 24px rgba(0,0,0,.18)', pointerEvents: 'none', zIndex: 60 }}>{banner}</div>
        )}

        {showResult && (
          <div className="modal-backdrop">
            <div role="alertdialog" aria-modal="true" aria-labelledby="mini-title" className="sheet good">
              <img className="badge" src={uiSrc('rewards/trophy')} alt="" />
              <h2 id="mini-title">{game.mistakes === 0 ? 'Hoàn hảo!' : 'Giỏi quá!'}</h2>
              <p className="subtitle">{game.mistakes === 0 ? 'Bé không sai lần nào!' : `Bé đã hoàn thành, sai ${game.mistakes} lần thôi.`}</p>
              {game.reward > 0 && <p className="gain">+{game.reward} xu</p>}
              <div className="row-wrap" style={{ gap: 12 }}>
                <button type="button" className="btn ghost" onClick={() => nav('/exercises')}>Thoát</button>
                <button type="button" className="btn big mint nudge" autoFocus onClick={game.next}>Chơi tiếp</button>
              </div>
            </div>
          </div>
        )}

        {portraitPhone && (
          <div role="dialog" aria-label="Xoay ngang màn hình" style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.55)', display: 'grid', placeItems: 'center', color: '#fff', textAlign: 'center', padding: 24, zIndex: 80 }}>
            <div><div style={{ fontSize: 64 }}>📱↻</div><p style={{ fontSize: 24, fontWeight: 800 }}>Bé xoay ngang màn hình để chơi nhé!</p></div>
          </div>
        )}
      </div>
    </Ctx.Provider>
  );
}
