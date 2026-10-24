import { useState, type CSSProperties, type MutableRefObject } from 'react';
import type { StatuePart } from '../atlas';
import StatueCanvas, { type StatueHandle } from '../StatueCanvas';
import type { StatueDef } from '../statues';
import type { TexturePainter } from '../texturePainter';
import { Mascot } from '@/features/companion/components/Mascot';
import { useCompanion } from '@/features/companion/CompanionProvider';
import { UiFit } from './art';
import { D, abs } from './design';
import { Deco, HomeBtn } from './Frame';

export interface Score {
  points: number;
  stars: 2 | 3;
  colors: number;
}

interface Props {
  def: StatueDef;
  parts: StatuePart[];
  painter: TexturePainter;
  handle: MutableRefObject<StatueHandle | null>;
  /** The whole statue as a transparent picture. */
  image: string | null;
  score: Score;
  /** Saves to the album (and pays the first-time reward); returns the coins paid. */
  save: () => number;
  otherStatue: () => void;
  keepPainting: () => void;
}

const pill = (grad: string, edge: string): CSSProperties => ({ border: '3px solid rgba(255,255,255,.9)', borderRadius: 40, background: grad, boxShadow: `0 5px 0 ${edge}`, color: '#fff', fontWeight: 800, fontSize: 30, textShadow: '0 2px 0 rgba(0,0,0,.2)', cursor: 'pointer', display: 'grid', placeItems: 'center' });

const noop = () => undefined;
const idle = { current: { load: 0, logMix: [0, 0, 0], water: 0, radius: 0.2, kind: 'round' } } as never;

/** Screen 4 of the design: the finished statue (still 3D: drag to turn it) on a stool, the score and the next steps. */
export function DoneScreen({ def, parts, painter, handle, image, score, save, otherStatue, keepPainting }: Props) {
  const [coins, setCoins] = useState<number | null>(null);
  const saved = coins !== null;
  const { mascot, sprite, state } = useCompanion();
  return (
    <>
      <HomeBtn x={18} y={16} />
      <div role="heading" aria-level={1} aria-label="Tác phẩm của bé" style={D(128, 8, 250, 60)}><UiFit n="ribbon-done" w={500} /></div>

      <div aria-hidden style={D(52, 388, 380, 150, { pointerEvents: 'none' })}><UiFit n="prop-table" w={760} /></div>
      <div style={D(40, 60, 400, 420)} aria-label={`Tượng ${def.name} bé đã tô: kéo để xoay`}>
        <StatueCanvas def={def} parts={parts} painter={painter} brushRef={idle} onBrush={noop} onStroke={noop} onEmpty={noop} handle={handle} zoom={1} viewOnly />
      </div>
      <Deco n="fx-sparkle" x={90} y={150} k={1.1} /><Deco n="fx-sparkle" x={640} y={120} k={1.4} delay={400} />
      <Deco n="fx-heart" x={96} y={560} k={0.9} delay={800} />

      <div style={D(452, 13, 282, 420, { background: 'linear-gradient(180deg, #fffaf1, #fff0d8)', border: '3px solid #f6e3c0', borderRadius: 34, boxShadow: '0 10px 24px rgba(90,40,20,.2)' })} />
      <div role="heading" aria-level={2} aria-label="Thật tuyệt vời! Bé đã tô xong rồi!" style={D(472, 22, 244, 66)}><UiFit n="card-done" w={488} /></div>
      <div style={D(482, 94, 242, 136, { background: '#fde6cf', borderRadius: 22, border: '3px solid #f6d3b0', overflow: 'hidden' })}>
        {image && <img src={image} alt="" style={{ position: 'absolute', inset: 4, width: 'calc(100% - 8px)', height: 'calc(100% - 8px)', objectFit: 'contain' }} />}
      </div>

      <div role="status" aria-label={`${score.points} trên 10 điểm, ${score.stars} sao`} style={D(482, 238, 242, 56, { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14 })}>
        <span aria-hidden style={{ display: 'flex', gap: 2, fontSize: 40, lineHeight: 1 }}>
          {[1, 2, 3].map((n) => <span key={n} style={{ filter: n <= score.stars ? undefined : 'grayscale(1) opacity(.35)' }}>⭐</span>)}
        </span>
        <span style={{ fontWeight: 800, fontSize: 40, color: '#e9578a', lineHeight: 1 }}>{score.points}<span style={{ fontSize: 30, color: '#5a2f1f' }}>/10</span></span>
      </div>
      {saved && coins > 0 && <div className="pop" style={D(640, 98, 74, 30, { borderRadius: 16, background: '#fff', border: '3px solid #ffd24d', fontWeight: 800, fontSize: 28, color: '#5a2f1f', display: 'grid', placeItems: 'center' })}>+{coins} xu</div>}

      <button type="button" disabled={saved} onClick={() => setCoins(save())} style={{ ...D(478, 304, 250, 52), ...pill('linear-gradient(180deg,#c3a6ff,#9a78f0)', '#7a56d0'), opacity: saved ? 0.85 : 1 }}><span aria-label="Lưu vào album">{saved ? '✓' : '🖼️'}</span></button>
      <button type="button" onClick={otherStatue} style={{ ...D(478, 364, 250, 52), ...pill('linear-gradient(180deg,#8ad0ff,#4aa8f5)', '#2f86d8') }}><span aria-label="Tô tượng khác">🎨 ➜</span></button>
      <div style={abs(1112, 716, 410, 410, { pointerEvents: 'none' })}><Mascot mascot={mascot} sprite={sprite} size={410} talking={state.activity === 'TALKING'} /></div>
      <button type="button" aria-label="Tô tiếp tượng này" onClick={keepPainting} style={{ ...D(20, 490, 150, 44), ...pill('linear-gradient(180deg,#fff,#fdeee0)', '#d9b79a'), color: '#5a2f1f', textShadow: 'none', fontSize: 28 }}><span aria-label="Tô tiếp">←</span></button>
    </>
  );
}
