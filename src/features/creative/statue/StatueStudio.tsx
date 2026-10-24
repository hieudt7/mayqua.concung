import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useCompanion } from '@/features/companion/CompanionProvider';
import { selectActiveChild, useProfileStore } from '@/features/onboarding/profileStore';
import { celebrateAt, confettiRain, flyCoins } from '@/shared/fx/fx';
import { claimCreativeReward } from '../services/rewardAdapter';
import { emptyState } from '../painting/ops';
import { useCreativeStore } from '../store/creativeStore';
import type { StatuePart } from './atlas';
import { addWater, dip, isEmpty, newBrush, withKind, type BrushKind, type BrushState } from './brush';
import { C } from './studio/design';
import { DesignFrame } from './studio/Frame';
import { DoneScreen } from './studio/DoneScreen';
import { MixScreen } from './studio/MixScreen';
import { PaintScreen, type Pick } from './studio/PaintScreen';
import type { StatueHandle } from './StatueCanvas';
import { STATUES, statueById } from './statues';
import * as storage from './statueStorage';
import { TexturePainter, type Patch } from './texturePainter';
import { SPEECH, fill } from '@/features/companion/speech';

/** Memory the undo history may hold (before + after pixels of the touched tiles). */
const HISTORY_BYTES = 24e6;

interface Entry {
  patch: Patch;
  before: BrushState;
  after: BrushState;
}
const SCENES = [1, 2, 3] as const;
type Scene = (typeof SCENES)[number];

/**
 * Every visit shows a different workshop picture than the last one (the three pictures take turns; remembered in
 * localStorage, random on the very first visit). A second call within 3 s returns the same picture: React StrictMode
 * builds state twice in development.
 */
function nextScene(): Scene {
  const KEY = 'kd.statue.scene';
  let last = { scene: 0, at: 0 };
  try { last = JSON.parse(localStorage.getItem(KEY) ?? '') as typeof last; } catch { /* first visit or storage unavailable */ }
  if (SCENES.includes(last.scene as Scene) && Date.now() - last.at < 3000) return last.scene as Scene;
  const i = SCENES.indexOf(last.scene as Scene);
  const next = i >= 0 ? SCENES[(i + 1) % SCENES.length] : SCENES[Math.floor(Math.random() * SCENES.length)];
  try { localStorage.setItem(KEY, JSON.stringify({ scene: next, at: Date.now() })); } catch { /* ignore */ }
  return next;
}

type View = 'paint' | 'mix' | 'done';

export default function StatueStudioRoute() {
  const { statueId = '' } = useParams();
  const def = statueById(statueId);
  if (!def) return <Navigate to={`/creative/statue/${STATUES[0].id}`} replace />;
  return <Shell defId={def.id} />;
}

/**
 * One persistent screen: frame, background, panels, brush, 3D canvas and texture all stay mounted. Choosing another
 * statue only swaps the statue's geometry and its painting (its draft); nothing else reloads.
 */
function Shell({ defId }: { defId: string }) {
  const [scene] = useState(nextScene);
  const [overlay, setOverlay] = useState<ReactNode>(null);
  return (
    <DesignFrame scene={scene} overlay={overlay}>
      <Studio defId={defId} setOverlay={setOverlay} />
    </DesignFrame>
  );
}

function Studio({ defId, setOverlay }: { defId: string; setOverlay: (n: ReactNode) => void }) {
  const def = statueById(defId)!;
  const nav = useNavigate();
  const child = useProfileStore(selectActiveChild)!;
  const { say, silence } = useCompanion();
  const painter = useMemo(() => new TexturePainter(), []);
  const handle = useRef<StatueHandle | null>(null);
  const key = storage.draftKey(child.id, def.id);
  const mixes = useCreativeStore((s) => s.byChild[child.id]?.mixes) ?? [];

  const [zoom, setZoom] = useState(1);
  const [view, setView] = useState<View>('paint');
  const [parts, setParts] = useState<StatuePart[] | null>(null);
  const [draftDone, setDraftDone] = useState(false);
  const [brush, setBrushState] = useState<BrushState>(() => newBrush(0.2));
  const brushRef = useRef(brush);
  const setBrush = useCallback((b: BrushState) => {
    brushRef.current = b;
    setBrushState(b);
  }, []);
  const [dialog, setDialog] = useState<null | 'reset'>(null);
  const [image, setImage] = useState<string | null>(null);
  const undoStack = useRef<Entry[]>([]);
  const redoStack = useRef<Entry[]>([]);
  const [, bump] = useState(0);
  const strokes = useRef(0);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const sayRef = useRef(say);
  sayRef.current = say;
  useEffect(() => {
    painter.revive();
    return () => painter.dispose();
  }, [painter]);

  // pending (debounced) save of the statue being left: flushed when switching, using the key of THAT statue
  const pendingKey = useRef<string | null>(null);
  const flushSave = useCallback(() => {
    clearTimeout(saveTimer.current);
    const k = pendingKey.current;
    pendingKey.current = null;
    if (!k) return;
    if (painter.isBlank()) return void storage.deleteDraft(k);
    void painter.toBlob().then((blob) => blob && storage.saveDraft(k, blob)); // toBlob snapshots the canvas immediately
  }, [painter]);

  // load the statue and ITS draft; the old statue stays on screen until the new one is ready, then both swap at once
  useEffect(() => {
    let alive = true;
    const first = !parts;
    const built = def.build();
    const draft = storage.loadDraft(key);
    Promise.all([built, draft]).then(async ([p, blob]) => {
      if (!alive) return;
      await painter.replaceWith(blob);
      if (!alive) return;
      undoStack.current = [];
      redoStack.current = [];
      strokes.current = 0;
      setParts(p);
      setDraftDone(true);
      bump((n) => n + 1);
      sayRef.current(fill(blob ? SPEECH.creative.statue.resume : first ? SPEECH.creative.statue.first : SPEECH.creative.statue.other, { statue: def.name }), 'QUESTION_START');
    });
    return () => {
      alive = false;
      flushSave();
      silence();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [def, key, painter, silence, flushSave]);

  const scheduleSave = useCallback(() => {
    clearTimeout(saveTimer.current);
    pendingKey.current = key;
    saveTimer.current = setTimeout(flushSave, 700);
  }, [key, flushSave]);
  useEffect(() => () => clearTimeout(saveTimer.current), []);

  // history is bounded by memory, not by count: oldest steps are forgotten first
  const trimHistory = useCallback(() => {
    let bytes = undoStack.current.reduce((n, e) => n + e.patch.bytes, 0);
    while (undoStack.current.length > 1 && (bytes > HISTORY_BYTES || undoStack.current.length > 40)) bytes -= undoStack.current.shift()!.patch.bytes;
  }, []);

  const onStroke = useCallback((patch: Patch | null, before: BrushState, after: BrushState) => {
    setBrush(after);
    if (!patch) return;
    undoStack.current.push({ patch, before, after });
    redoStack.current = [];
    trimHistory();
    strokes.current++;
    bump((n) => n + 1);
    scheduleSave();
  }, [setBrush, scheduleSave, trimHistory]);
  const onEmpty = useCallback(() => undefined, []); // the spoken reminder is the timer below, not each stroke

  // Out of paint: after 20 s the mascot reminds the child to dip the brush (then every 25 s while it stays dry).
  const hadPaint = useRef(false);
  const dry = isEmpty(brush);
  if (!dry) hadPaint.current = true;
  useEffect(() => {
    if (!dry || !hadPaint.current || view !== 'paint' || dialog) return;
    let t: ReturnType<typeof setTimeout>;
    const remind = (ms: number) => {
      t = setTimeout(() => {
        sayRef.current(SPEECH.creative.statue.outOfPaint, 'ANSWER_WRONG');
        remind(25000);
      }, ms);
    };
    remind(20000);
    return () => clearTimeout(t);
  }, [dry, view, dialog]);

  const redraw = () => handle.current?.rotateBy(0);
  const undo = () => {
    const e = undoStack.current.pop();
    if (!e) return;
    painter.apply(e.patch, 'before');
    setBrush(e.before);
    redoStack.current.push(e);
    bump((n) => n + 1);
    redraw();
    scheduleSave();
  };
  const redo = () => {
    const e = redoStack.current.pop();
    if (!e) return;
    painter.apply(e.patch, 'after');
    setBrush(e.after);
    undoStack.current.push(e);
    bump((n) => n + 1);
    redraw();
    scheduleSave();
  };
  const reset = () => {
    const patch = painter.clear();
    if (patch) {
      undoStack.current.push({ patch, before: brushRef.current, after: brushRef.current });
      redoStack.current = [];
    }
    redraw();
    bump((n) => n + 1);
    scheduleSave();
    setDialog(null);
  };

  const pickColor = (hex: string) => setBrush(dip(brushRef.current, hex));
  const takeColor = (tray: BrushState) => setBrush({ ...tray, radius: brushRef.current.radius, kind: brushRef.current.kind });
  const setKind = (k: BrushKind) => setBrush(withKind(brushRef.current, k));

  const snapshot = () => {
    const png = handle.current?.capture(1024, 'image/png');
    if (!png) return;
    const a = document.createElement('a');
    a.href = png;
    a.download = `tuong-${def.id}.png`;
    a.click();
    say(SPEECH.creative.statue.snap, 'QUESTION_START');
  };
  const [score, setScore] = useState({ points: 7, stars: 2 as 2 | 3, colors: 0 });
  const finish = () => {
    if (painter.isBlank()) return void say(SPEECH.creative.statue.blank, 'QUESTION_START');
    setImage(handle.current?.capture(600, 'image/png') ?? null);
    const sc = painter.score(parts?.[0]?.islands);
    setScore(sc);
    setView('done');
    confettiRain();
    const praise = SPEECH.creative.statue.praise;
    const line = sc.points >= 10 ? praise['10'] : sc.points >= 9 ? praise['9'] : sc.points >= 8 ? praise['8'] : praise['7'];
    say(fill(SPEECH.creative.statue.score, { points: sc.points, praise: line }), 'ANSWER_CORRECT');
  };
  const saveAlbum = (): number => {
    const small = handle.current?.capture(320, 'image/jpeg') ?? image ?? undefined;
    useCreativeStore.getState().addAlbum(child.id, { id: crypto.randomUUID?.() ?? String(Date.now()), kind: 'statue', refId: def.id, title: `Tượng ${def.name}`, state: emptyState(), image: small, createdAt: new Date().toISOString() });
    const gained = claimCreativeReward(child.id, `statue:${def.id}`);
    celebrateAt(window.innerWidth / 2, window.innerHeight * 0.4);
    if (gained) flyCoins(window.innerWidth * 0.75, window.innerHeight * 0.4, gained);
    say(SPEECH.creative.statue.saved, 'ANSWER_CORRECT');
    return gained;
  };
  const otherStatue = () => {
    const i = STATUES.findIndex((s) => s.id === def.id);
    nav(`/creative/statue/${STATUES[(i + 1) % STATUES.length].id}`);
  };

  const statues: Pick[] = STATUES.map((d) => ({ def: d, thumb: `/assets/statues/thumbs/${d.id}.webp` }));
  const ready = !!parts && draftDone;

  const resetRef = useRef(reset);
  resetRef.current = reset;
  useEffect(() => {
    setOverlay(
      dialog === 'reset' ? (
        <div className="modal-backdrop">
          <div role="alertdialog" aria-modal="true" aria-label="Xóa hết" className="sheet reveal">
            <h2>Xóa hết và tô lại nhé?</h2>
            <p className="subtitle">Tượng sẽ trở về màu trắng.</p>
            <div className="row-wrap" style={{ gap: 12 }}>
              <button type="button" className="btn ghost" autoFocus onClick={() => setDialog(null)}>Không</button>
              <button type="button" className="btn mint" onClick={() => resetRef.current()}>Có, xóa đi</button>
            </div>
          </div>
        </div>
      ) : null,
    );
    return () => setOverlay(null);
  }, [dialog, setOverlay]);

  return (
    <>
      {view === 'paint' && (
        <PaintScreen
          def={def} parts={ready ? parts : null} painter={painter} brushRef={brushRef} brush={brush} onBrush={setBrush} onStroke={onStroke} onEmpty={onEmpty} handle={handle}
          hasStrokes={undoStack.current.length > 0} canUndo={undoStack.current.length > 0} canRedo={redoStack.current.length > 0}
          undo={undo} redo={redo} askReset={() => (painter.isBlank() ? say(SPEECH.creative.statue.resetBlank, 'QUESTION_START') : setDialog('reset'))} finish={finish}
          statues={statues} zoom={zoom} setZoom={setZoom} snapshot={snapshot} onPickStatue={(id) => id !== def.id && nav(`/creative/statue/${id}`, { replace: true })}
          pickColor={pickColor} setKind={setKind}
        />
      )}
      {view === 'mix' && (
        <MixScreen
          mixes={mixes} saveMix={(hex) => useCreativeStore.getState().addMix(child.id, hex)} clearMixes={() => useCreativeStore.getState().clearMixes(child.id)}
          takeColor={takeColor} addBrushWater={() => setBrush(addWater(brushRef.current))} back={() => setView('paint')}
        />
      )}
      {view === 'done' && parts && <DoneScreen def={def} parts={parts} painter={painter} handle={handle} image={image} score={score} save={saveAlbum} otherStatue={otherStatue} keepPainting={() => setView('paint')} />}
      {!ready && view === 'paint' && <div role="status" style={{ position: 'absolute', left: 408, top: 480, width: 720, textAlign: 'center', fontWeight: 800, fontSize: 40, color: C.ink }}>Đang chuẩn bị tượng…</div>}
    </>
  );
}
