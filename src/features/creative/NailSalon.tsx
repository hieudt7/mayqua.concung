import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCompanion } from '@/features/companion/CompanionProvider';
import { useIdleCoach } from '@/features/companion/useIdleCoach';
import { selectActiveChild, useProfileStore } from '@/features/onboarding/profileStore';
import { useBalance } from '@/features/economy/economyStore';
import { celebrateAt, confettiRain, flyCoins } from '@/shared/fx/fx';
import { T } from '@/features/dollhouse/ui/theme';
import { useViewport } from '@/shared/hooks/useViewport';
import { BRUSH_SIZES } from './data/palette';
import { HANDS, NAIL_SHAPES, POLISH, STICKERS, buildNailDoc, type Hand, type NailShape } from './data/nails';
import { RegionCanvas } from './painting/RegionCanvas';
import { emptyState, isEmpty, ratioOf } from './painting/ops';
import type { ArtState, Tool } from './painting/types';
import { claimCreativeReward } from './services/rewardAdapter';
import { draftKey, useCreativeStore } from './store/creativeStore';
import { Chips, Sheet, Swatches, ToolBtn } from './ui/controls';
import { EditorFrame } from './ui/EditorFrame';
import { BrushIcon, BucketIcon, EraserIcon, Holding, ResetIcon } from './ui/ToolIcons';
import { useArtwork } from './ui/useArtwork';
import { SPEECH, fill } from '@/features/companion/speech';

/** Mirrors paint and stickers when switching hands, so a design looks the same on the other hand. */
export function mirrorState(s: ArtState, width: number): ArtState {
  return {
    fills: s.fills,
    strokes: s.strokes.map((k) => ({ ...k, points: k.points.map(([x, y]) => [width - x, y] as [number, number]) })),
    stickers: s.stickers.map((k) => ({ ...k, x: width - k.x })),
  };
}

const POLISH_NAMES: Record<string, string> = { '#ff6b81': 'hồng', '#ff4757': 'đỏ', '#ff9f43': 'cam', '#ffd93d': 'vàng', '#7bed9f': 'xanh bạc hà', '#2ed573': 'xanh lá', '#70a1ff': 'xanh da trời', '#5352ed': 'xanh dương', '#a29bfe': 'tím', '#ff9ff3': 'hồng nhạt', '#f8c291': 'be', '#ffffff': 'trắng' };

/** /creative/nails: five nails, each its own clipped region. */
export default function NailSalon() {
  const nav = useNavigate();
  const child = useProfileStore(selectActiveChild)!;
  const coins = useBalance(child.id);
  const { say, silence } = useCompanion();
  const key = draftKey('nails');
  const draft = useRef(useCreativeStore.getState().byChild[child.id]?.drafts[key]).current;
  const [hand, setHand] = useState<Hand>(draft?.hand ?? 'right');
  const [shape, setShape] = useState<NailShape>(draft?.shape ?? 'round');
  const handRef = useRef({ hand, shape });
  handRef.current = { hand, shape };
  const art = useArtwork(child.id, key, draft?.state ?? emptyState(), () => handRef.current);
  const [tool, setTool] = useState<Tool>('fill');
  const [color, setColor] = useState<string>(POLISH[0]);
  const [glyph, setGlyph] = useState<string>(STICKERS[0]);
  const [brush, setBrush] = useState<'s' | 'm' | 'l'>('s');
  const [dialog, setDialog] = useState<null | 'reset' | { saved: number }>(null);
  const stage = useRef<HTMLDivElement>(null);
  const vp = useViewport();
  const tight = vp.compact || vp.short;
  const doc = useMemo(() => buildNailDoc(hand, shape), [hand, shape]);

  const sayRef = useRef(say);
  sayRef.current = say;
  useEffect(() => {
    sayRef.current('Chào mừng bé đến tiệm nail! Bé chọn màu rồi chạm vào móng tay để sơn nhé!', 'QUESTION_START');
    return silence;
  }, [silence]);
  useIdleCoach({
    active: dialog === null, resetKey: `${art.state.strokes.length}:${Object.keys(art.state.fills).length}:${art.state.stickers.length}`,
    steps: SPEECH.creative.nails.idle,
    say: (t) => say(t, 'QUESTION_START'), firstMs: 14000, gapMs: 16000,
  });

  const pickColor = (c: string) => {
    setColor(c);
    if (tool === 'erase' || tool === 'sticker') setTool('fill');
    say(fill(SPEECH.creative.colorName, { color: POLISH_NAMES[c] ?? '' }), 'QUESTION_START');
  };
  const switchHand = (h: Hand) => {
    if (h === hand) return;
    setHand(h);
    art.commit(mirrorState(art.state, doc.width));
  };

  const save = () => {
    if (isEmpty(art.state)) {
      say(SPEECH.creative.nails.blank, 'QUESTION_START');
      return;
    }
    useCreativeStore.getState().addAlbum(child.id, { id: crypto.randomUUID?.() ?? String(Date.now()), kind: 'nails', refId: hand, title: 'Móng tay xinh', state: art.state, hand, shape, createdAt: new Date().toISOString() });
    const gained = claimCreativeReward(child.id, 'nails');
    const r = stage.current?.getBoundingClientRect();
    if (r) {
      celebrateAt(r.left + r.width / 2, r.top + r.height / 2);
      if (gained) flyCoins(r.left + r.width / 2, r.top + r.height / 2, gained);
    }
    confettiRain();
    say(SPEECH.creative.nails.saved, 'ANSWER_CORRECT');
    setDialog({ saved: gained });
  };

  return (
    <EditorFrame
      ratio={ratioOf(doc)} title="Tiệm Nail" backTo="/games" coins={coins}
      undo={art.undo} redo={art.redo} canUndo={art.canUndo} canRedo={art.canRedo} onSave={save}
      canvas={<div ref={stage} style={{ width: '100%', height: '100%' }}><RegionCanvas doc={doc} state={art.state} tool={tool} color={color} glyph={glyph} brush={BRUSH_SIZES.find((b) => b.id === brush)!.w * 0.4} onCommit={art.commit} /></div>}
      controls={
        <>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', alignItems: 'center' }}>
            {tool === 'fill' ? <Holding name="xô sơn" color={color}><BucketIcon color={color} size={44} /></Holding> : tool === 'brush' ? <Holding name="cọ" color={color}><BrushIcon color={color} size={44} /></Holding> : tool === 'erase' ? <Holding name="cục tẩy"><EraserIcon size={44} /></Holding> : undefined}
            <ToolBtn icon={(s) => <BucketIcon color={color} size={s} />} label="Sơn móng" active={tool === 'fill'} onClick={() => setTool('fill')} />
            <ToolBtn icon={(s) => <BrushIcon color={color} size={s} />} label="Cọ vẽ" active={tool === 'brush'} onClick={() => setTool('brush')} />
            <ToolBtn emoji="⭐" label="Hình dán" active={tool === 'sticker'} onClick={() => setTool('sticker')} />
            <ToolBtn icon={(s) => <EraserIcon size={s} />} label="Tẩy" active={tool === 'erase'} onClick={() => setTool('erase')} />
            <ToolBtn icon={(s) => <ResetIcon size={s} />} label="Xóa hết" disabled={isEmpty(art.state)} onClick={() => setDialog('reset')} />
            {(tool === 'brush' || tool === 'erase') && <Chips label="Cỡ cọ" items={BRUSH_SIZES.map((b) => ({ id: b.id, label: b.label }))} value={brush} onPick={setBrush} />}
            <Chips label="Hình dạng móng" items={NAIL_SHAPES} value={shape} onPick={setShape} />
            <Chips label="Bàn tay" items={HANDS} value={hand} onPick={switchHand} />
          </div>
          {tool === 'sticker' ? (
            <div role="radiogroup" aria-label="Chọn hình dán" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
              {STICKERS.map((g) => (
                <button key={g} type="button" role="radio" aria-checked={g === glyph} aria-label={`Hình ${g}`} onClick={() => setGlyph(g)} style={{ width: tight ? 38 : 46, height: tight ? 38 : 46, fontSize: tight ? 22 : 28, borderRadius: 14, border: `4px solid ${g === glyph ? T.pinkDeep : '#fff'}`, background: g === glyph ? '#ffe3ee' : '#fff', boxShadow: T.shadow, cursor: 'pointer', padding: 0 }}>{g}</button>
              ))}
            </div>
          ) : (
            <Swatches colors={POLISH} value={color} onPick={pickColor} names={POLISH_NAMES} />
          )}
        </>
      }
    >
      {dialog === 'reset' && (
        <Sheet title="Xóa hết và sơn lại nhé?" tone="reveal">
          <p className="subtitle">Móng tay sẽ trở về như ban đầu.</p>
          <div className="row-wrap" style={{ gap: 12 }}>
            <button type="button" className="btn ghost" autoFocus onClick={() => setDialog(null)}>Không</button>
            <button type="button" className="btn mint" onClick={() => { art.reset(); setDialog(null); }}>Có, xóa đi</button>
          </div>
        </Sheet>
      )}
      {dialog && dialog !== 'reset' && (
        <Sheet title="Móng tay đã vào album!">
          {dialog.saved > 0 && <p className="gain">+{dialog.saved} xu</p>}
          <div className="row-wrap" style={{ gap: 12 }}>
            <button type="button" className="btn ghost" onClick={() => setDialog(null)}>Làm tiếp</button>
            <button type="button" className="btn mint" autoFocus onClick={() => nav('/creative/album')}>Xem album</button>
          </div>
        </Sheet>
      )}
    </EditorFrame>
  );
}
