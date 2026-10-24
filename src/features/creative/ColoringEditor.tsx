import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useCompanion } from '@/features/companion/CompanionProvider';
import { useIdleCoach } from '@/features/companion/useIdleCoach';
import { selectActiveChild, useProfileStore } from '@/features/onboarding/profileStore';
import { useBalance } from '@/features/economy/economyStore';
import { celebrateAt, confettiRain, flyCoins } from '@/shared/fx/fx';
import { BRUSH_WIDTH, PENCIL_COLORS, PENCIL_NAMES } from './data/palette';
import { usePageDoc } from './data/usePageDoc';
import type { ArtDocument } from './painting/types';
import { computeNumbering } from './painting/numbering';
import { RegionCanvas } from './painting/RegionCanvas';
import { sampleFills } from './painting/sample';
import { emptyState, isEmpty, ratioOf } from './painting/ops';
import type { ArtState } from './painting/types';
import { claimCreativeReward } from './services/rewardAdapter';
import { draftKey, useCreativeStore } from './store/creativeStore';
import { Sheet } from './ui/controls';
import { PencilBox } from './ui/PencilBox';
import { ERASER_TIP, PENCIL_TIP, eraserDataUri, pencilDataUri } from './ui/pencilCursor';
import { HeldTool } from './ui/HeldTool';
import { EraserButton } from './ui/EraserButton';
import { NotebookFrame } from './ui/NotebookFrame';
import { useArtwork } from './ui/useArtwork';
import { useViewport } from '@/shared/hooks/useViewport';
import { SPEECH, fill } from '@/features/companion/speech';

export default function ColoringEditorRoute() {
  const { pageId = '' } = useParams();
  const doc = usePageDoc(pageId);
  if (doc === null) return <Navigate to="/creative/coloring" replace />;
  if (!doc) return <div role="status" style={{ display: 'grid', placeItems: 'center', height: '100dvh', fontSize: 28, fontWeight: 800 }}>Đang chuẩn bị tranh…</div>;
  return <Editor key={pageId} pageId={pageId} doc={doc} />;
}

function Editor({ pageId, doc }: { pageId: string; doc: ArtDocument }) {
  const nav = useNavigate();
  const vp = useViewport();
  const child = useProfileStore(selectActiveChild)!;
  const coins = useBalance(child.id);
  const { say, silence } = useCompanion();
  const key = draftKey('coloring', pageId);
  const draft = useRef(useCreativeStore.getState().byChild[child.id]?.drafts[key]).current;
  const art = useArtwork(child.id, key, draft?.state ?? emptyState());
  // every region big enough to paint carries a small number: a hint that it can be coloured, gone once it is fully coloured
  const labels = useMemo(() => computeNumbering(doc), [doc]);
  const [color, setColor] = useState<string>('#e84aa8');
  const [erasing, setErasing] = useState(false);
  const [dialog, setDialog] = useState<null | 'sample' | { saved: number }>(null);
  const sample = useMemo(() => ({ ...emptyState(), fills: doc.sampleFills ?? sampleFills(labels) }), [doc, labels]);
  const hasSample = !!doc.sampleFills || labels.length > 0;
  const stage = useRef<HTMLDivElement>(null);
  // voice: welcome, then gentle nudges while the child does nothing
  const sayRef = useRef(say);
  sayRef.current = say;
  useEffect(() => {
    sayRef.current(draft ? 'Mình tô tiếp nhé! Bé chọn bút rồi tô lên hình nào!' : 'Bé chọn một cây bút rồi kéo ngón tay trên hình để tô nhé!', 'QUESTION_START');
    return silence;
  }, [draft, silence]);
  useIdleCoach({
    active: dialog === null, resetKey: `${pageId}:${art.state.strokes.length}:${Object.keys(art.state.fills).length}`,
    steps: labels.length ? SPEECH.creative.coloring.numberIdle : SPEECH.creative.coloring.idle,
    say: (t) => say(t, 'QUESTION_START'), firstMs: 14000, gapMs: 16000,
  });

  const pickColor = (c: string) => {
    setColor(c);
    setErasing(false);
    say(fill(SPEECH.creative.colorName, { color: PENCIL_NAMES[c] ?? '' }), 'QUESTION_START');
  };

  const save = () => {
    if (isEmpty(art.state)) {
      say(SPEECH.creative.coloring.blank, 'QUESTION_START');
      return;
    }
    useCreativeStore.getState().addAlbum(child.id, { id: crypto.randomUUID?.() ?? String(Date.now()), kind: 'coloring', refId: pageId, title: doc.title, state: art.state, createdAt: new Date().toISOString() });
    const gained = claimCreativeReward(child.id, `coloring:${pageId}`);
    const r = stage.current?.getBoundingClientRect();
    if (r) {
      celebrateAt(r.left + r.width / 2, r.top + r.height / 2);
      if (gained) flyCoins(r.left + r.width / 2, r.top + r.height / 2, gained);
    }
    confettiRain();
    say(SPEECH.creative.coloring.saved, 'ANSWER_CORRECT');
    setDialog({ saved: gained });
  };

  return (
    <NotebookFrame
      ratio={ratioOf(doc)} title={doc.title} backTo="/creative/coloring" coins={coins}
      undo={art.undo} redo={art.redo} canUndo={art.canUndo} canRedo={art.canRedo} onSave={save}
      canvas={<div ref={stage} style={{ width: '100%', height: '100%' }}><RegionCanvas doc={doc} state={art.state} tool={erasing ? 'erase' : 'brush'} color={color} brush={BRUSH_WIDTH} onCommit={art.commit} numbers={labels} /></div>}
      sample={hasSample && (
        <button type="button" aria-label="Xem tranh mẫu to hơn" onClick={() => { setDialog('sample'); say(SPEECH.creative.coloring.sample, 'QUESTION_START'); }} style={{ flex: '0 0 auto', width: vp.w > vp.h ? `min(100cqw, ${(ratioOf(doc) * 62).toFixed(1)}cqh)` : `min(${vp.compact ? 100 : 34}%, 200px, ${(ratioOf(doc) * 22).toFixed(1)}dvh)`, alignSelf: 'flex-start', padding: 4, border: '3px solid #fff', borderRadius: 14, background: '#fff', boxShadow: '0 3px 10px rgba(0,0,0,.28)', cursor: 'pointer', transform: 'rotate(2deg)', overflow: 'hidden' }}>
          <SamplePicture doc={doc} state={sample} />
          <span style={{ display: 'block', fontSize: 12, fontWeight: 800, color: '#6b4a5e', paddingTop: 2 }}>Tranh mẫu</span>
        </button>
      )}
      eraser={<EraserButton size={vp.short || vp.compact ? 46 : 56} active={erasing} onClick={() => { setErasing((on) => !on); if (!erasing) say(SPEECH.creative.coloring.erase, 'QUESTION_START'); }} />}
      pencils={(place) => <PencilBox bare side={place === 'left'} pencilWidth={vp.short ? 22 : 34} colors={PENCIL_COLORS} value={erasing ? '' : color} onPick={pickColor} names={PENCIL_NAMES} />}
    >
      {dialog === 'sample' && (
        <Sheet title="Tranh mẫu">
          <div style={{ width: `min(80vw, ${Math.round(ratioOf(doc) * 50)}dvh)`, margin: '0 auto', borderRadius: 18, overflow: 'hidden', background: '#fff' }}><SamplePicture doc={doc} state={sample} /></div>
          <p className="subtitle">Bé xem cho vui thôi, thích tô màu nào cũng được!</p>
          <button type="button" className="btn mint" autoFocus onClick={() => setDialog(null)}>Đã xem rồi</button>
        </Sheet>
      )}
      {dialog && dialog !== 'sample' && (
        <Sheet title="Tranh đã vào album!">
          {dialog.saved > 0 && <p className="gain">+{dialog.saved} xu</p>}
          <div className="row-wrap" style={{ gap: 12 }}>
            <button type="button" className="btn ghost" onClick={() => setDialog(null)}>Tô tiếp</button>
            <button type="button" className="btn mint" autoFocus onClick={() => nav('/creative/album')}>Xem album</button>
            <button type="button" className="btn sky" onClick={() => nav('/creative/coloring')}>Tranh khác</button>
          </div>
        </Sheet>
      )}
      <HeldTool src={erasing ? eraserDataUri() : pencilDataUri(color)} tip={erasing ? ERASER_TIP : PENCIL_TIP} hidden={dialog !== null} />
    </NotebookFrame>
  );
}

/** The picture's sample: its hand-coloured regions, or a colouring derived from the geometry. */
function SamplePicture({ doc, state }: { doc: ArtDocument; state: ArtState }) {
  return <div style={{ aspectRatio: String(ratioOf(doc)), borderRadius: 10, overflow: 'hidden', background: '#fff' }}><RegionCanvas doc={doc} state={state} readOnly label="Tranh mẫu" /></div>;
}
