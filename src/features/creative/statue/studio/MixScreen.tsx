import { useRef, useState } from 'react';
import { Mascot } from '@/features/companion/components/Mascot';
import { useCompanion } from '@/features/companion/CompanionProvider';
import { PIGMENTS, addWater, brushColor, colorName, dip, newBrush, type BrushState } from '../brush';
import { MAX_MIXES } from '../../store/creativeStore';
import { Bottle, M, UiFit, fitK } from './art';
import { Ui } from './art';
import { D, abs } from './design';
import { ArtBtn, HomeBtn, PillBtn, TitlePill } from './Frame';
import { SPEECH, fill } from '@/features/companion/speech';

interface Props {
  /** Saved mixed colours of the child. */
  mixes: string[];
  saveMix: (hex: string) => void;
  clearMixes: () => void;
  /** The painting brush picks up what is in the tray's centre well. */
  takeColor: (tray: BrushState, hex: string) => void;
  /** Dip the painting brush in the water cup. */
  addBrushWater: () => void;
  back: () => void;
}

/** Well centres on the sheet (px); the tray is shown at the mock-up's size and position. */
const WELLS: { id: string; x: number; y: number }[] = [
  { id: 'red', x: 945, y: 505 }, { id: 'yellow', x: 1052, y: 485 }, { id: 'green', x: 1160, y: 495 }, { id: 'orange', x: 915, y: 580 },
  { id: 'purple', x: 1197, y: 570 }, { id: 'pink', x: 995, y: 632 }, { id: 'brown', x: 1130, y: 632 },
];
const TK = 2.7;
const VX = 232; // stage position of the tray's visible left/top edge
const VY = 350;
const tx = (sx: number) => VX + (sx - 848 - M.tray.ox) * TK;
const ty = (sy: number) => VY + (sy - 442 - M.tray.oy) * TK;
const BOTTLES = [['red', 167], ['yellow', 240], ['blue', 312], ['green', 382], ['purple', 454], ['pink', 522]] as const;
const SAVED_X = [207, 288, 358, 428, 498, 568];
const card = (extra: React.CSSProperties = {}): React.CSSProperties => ({ background: 'linear-gradient(180deg, #fff9ee, #ffeccc)', border: '4px solid #f6d79c', borderRadius: 26, boxShadow: '0 6px 0 rgba(214,160,90,.35), 0 12px 20px rgba(110,60,30,.2)', ...extra });

const hex2 = (n: number) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0');
/** The colour as it looks with water added: pulled towards white. */
function thin(hex: string, water: number): string {
  const n = parseInt(hex.slice(1), 16);
  const k = Math.min(0.6, water * 0.6);
  const ch = (v: number) => v + (255 - v) * k;
  return `#${hex2(ch((n >> 16) & 255))}${hex2(ch((n >> 8) & 255))}${hex2(ch(n & 255))}`;
}

/** Screen 2 of the design: "Pha màu nước" — pour paints into the tray, add water, stir, keep the new colour. */
export function MixScreen({ mixes, saveMix, clearMixes, takeColor, addBrushWater, back }: Props) {
  const { mascot, sprite: pose, state, say } = useCompanion();
  const [tray, setTray] = useState<BrushState>(() => newBrush());
  const [comps, setComps] = useState<string[]>([]);
  const [stirred, setStirred] = useState(true);
  const [stirring, setStirring] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const empty = tray.load < 0.05;
  const mixed = empty ? '#ffffff' : thin(brushColor(tray), tray.water);
  const talk = (_t: string) => undefined; // tray taps stay quiet and caption-free (children cannot read yet)

  const pour = (hex: string, name: string) => {
    const next = [...comps, hex];
    setComps(next);
    setTray((t) => dip(t, hex, 0.3));
    setStirred(next.length < 2);
    talk(next.length < 2 ? `Màu ${name}! Bé thêm một màu nữa nhé!` : `Thêm màu ${name}! Bé bấm Khuấy màu nhé!`);
  };
  const drop = () => {
    if (empty) return talk('Bé đổ màu vào khay trước nhé!');
    setTray((t) => addWater(t, 0.25));
    talk('Nhỏ thêm nước, màu nhạt đi rồi!');
  };
  const stir = () => {
    if (empty) return talk('Bé đổ màu vào khay trước nhé!');
    setStirring(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setStirring(false);
      setStirred(true);
      say(fill(SPEECH.creative.statue.mixed, { color: colorName(mixed) }), 'QUESTION_START');
    }, 1100);
  };
  const wipe = () => {
    setTray(newBrush());
    setComps([]);
    setStirred(true);
    talk('Khay sạch rồi! Bé pha màu mới nhé!');
  };
  const dipBrush = () => {
    if (empty) return talk('Bé đổ màu vào khay trước nhé!');
    if (!stirred) return talk('Bé khuấy màu cho đều trước nhé!');
    takeColor(tray, mixed);
    talk(`Cọ đã có màu ${colorName(mixed)}! Bé quay lại tô nhé!`);
  };
  const keep = () => {
    if (empty || !stirred) return talk(empty ? 'Bé pha một màu rồi mình cất nhé!' : 'Bé khuấy màu cho đều trước nhé!');
    saveMix(mixed);
    talk(`Cất màu ${colorName(mixed)} rồi!`);
  };

  const swirl = !stirred && comps.length >= 2 ? `conic-gradient(from 0deg, ${[...comps, comps[0]].join(', ')})` : undefined;

  return (
    <>
      <HomeBtn to="/games" label="Về trò chơi" />
      <TitlePill color="blue" />
      <div style={D(612, 10, 150, 170, { pointerEvents: 'none' })}><Mascot mascot={mascot} sprite={pose} size={300} talking={state.activity === 'TALKING'} /></div>

      <div style={D(27, 130, 86, 288)}><UiFit n="tools-rail" w={172} /></div>
      {[['Đổ màu', () => talk('Bé chạm vào chai màu hoặc khay màu nhé!')], ['Nhỏ giọt', drop], ['Khuấy màu', stir]].map(([label, fn], i) => (
        <button key={label as string} type="button" aria-label={label as string} onClick={fn as () => void} style={{ ...D(27, 130 + i * 96, 86, 96), background: 'none', border: 0, cursor: 'pointer' }} />
      ))}

      {BOTTLES.map(([id, cx]) => {
        const c = PIGMENTS.find((x) => x.id === id)!;
        return (
          <button key={id} type="button" aria-label={`Đổ màu ${c.name} vào khay`} onClick={() => pour(c.hex, c.name)} style={{ ...D(cx - 34, 96, 68, 100), background: 'none', border: 0, padding: 0, cursor: 'pointer', display: 'grid', placeItems: 'end center' }}>
            <Bottle color={c.hex} size={128} />
          </button>
        );
      })}

      <div style={abs(VX, VY)}><Ui n="tray" k={TK} /></div>
      {WELLS.map((w) => {
        const c = PIGMENTS.find((x) => x.id === w.id)!;
        return <button key={w.id} type="button" aria-label={`Lấy màu ${c.name} vào ô giữa`} onClick={() => pour(c.hex, c.name)} style={{ ...abs(tx(w.x) - 100, ty(w.y) - 62, 200, 124), borderRadius: '50%', background: 'none', border: 0, cursor: 'pointer', padding: 0 }} />;
      })}
      <button type="button" aria-label="Chấm cọ vào màu đã pha" onClick={dipBrush} className={stirring ? 'statue-stir' : undefined} style={{ ...abs(tx(1057) - 190, ty(562) - 96, 380, 192), borderRadius: '50%', border: '6px solid rgba(255,255,255,.9)', background: swirl ?? `radial-gradient(ellipse at 38% 30%, #fff8 0 10%, transparent 11%), ${mixed}`, boxShadow: 'inset 0 -10px 0 rgba(0,0,0,.12)', cursor: 'pointer', padding: 0, transition: 'background .4s' }}>
        
      </button>
      <div aria-hidden style={{ ...abs(tx(1057) - 62, ty(562) - 330, 124, 330), pointerEvents: 'none', transform: 'rotate(34deg)', transformOrigin: '50% 100%' }}><Ui n="brush-round" k={330 / M['brush-round'].ph} /></div>

      <div style={D(627, 215, 125, 130, { pointerEvents: 'none' })}><UiFit n="cup" w={250} /></div>
      <button type="button" aria-label="Cốc nước: nhúng cọ vào nước" onClick={() => { addBrushWater(); talk('Cọ có thêm nước rồi!'); }} style={{ ...D(627, 215, 125, 130), background: 'none', border: 0, cursor: 'pointer' }} />
      <div style={D(662, 365, 82, 78, { pointerEvents: 'none' })}><UiFit n="sponge" w={164} /></div>
      <button type="button" aria-label="Lau khay" onClick={wipe} style={{ ...D(662, 365, 82, 78), background: 'none', border: 0, cursor: 'pointer' }} />

      <PillBtn x={54} y={936} w={262} h={140} onClick={back} size={30}><span aria-label="Trở về tô tượng" style={{ fontSize: 56, lineHeight: 1 }}>←</span></PillBtn>
      <div style={D(167, 448, 510, 100, card({ borderRadius: 28 }))}>
      </div>
      {mixes.map((hex, i) => (
        <button key={hex} type="button" aria-label={`Dùng màu đã pha ${colorName(hex)}`} onClick={() => { takeColor({ ...dip(newBrush(), hex, 0.6) }, hex); talk(`Cọ đã có màu ${colorName(hex)}!`); }} style={{ ...D(SAVED_X[i] - 23, 485, 46, 46), borderRadius: '50%', border: '5px solid #fff', background: hex, boxShadow: '0 3px 0 rgba(150,100,60,.35)', cursor: 'pointer', padding: 0 }} />
      ))}
      {mixes.length < MAX_MIXES && (
        <button type="button" aria-label="Cất màu vừa pha" onClick={keep} style={{ ...D(SAVED_X[mixes.length] - 23, 485, 46, 46), borderRadius: '50%', border: '4px dashed #eab45e', background: '#fffaf0', color: '#e8a64a', fontSize: 52, fontWeight: 800, lineHeight: 1, cursor: 'pointer', padding: 0 }}>+</button>
      )}
      <ArtBtn n="btn-clear-mix" x={1378} y={956} k={fitK('btn-clear-mix', 132)} label="Xóa màu" disabled={mixes.length === 0} onClick={() => setConfirmClear(true)} />

      {confirmClear && (
        <div className="modal-backdrop" style={{ position: 'absolute' }}>
          <div role="alertdialog" aria-modal="true" aria-label="Xóa các màu đã pha" className="sheet reveal">
            <h2>Xóa các màu đã pha nhé?</h2>
            <div className="row-wrap" style={{ gap: 12 }}>
              <button type="button" className="btn ghost" autoFocus onClick={() => setConfirmClear(false)}>Không</button>
              <button type="button" className="btn mint" onClick={() => { clearMixes(); setConfirmClear(false); }}>Có, xóa đi</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
