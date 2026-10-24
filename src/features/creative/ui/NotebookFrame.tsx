import type { ReactNode } from 'react';
import { BackButton, CoinBadge, Page } from '@/shared/components/ui';
import { RoundBtn } from '@/features/dollhouse/ui/theme';
import { Mascot } from '@/features/companion/components/Mascot';
import { useCompanion } from '@/features/companion/CompanionProvider';
import { useViewport } from '@/shared/hooks/useViewport';

const COVER = '#2d6cb3';
const COVER_DARK = '#1b4a7c';
const RINGS = 14;
/** Metal spiral rings down the left edge of the notebook. */
function Spiral() {
  return (
    <div aria-hidden style={{ position: 'absolute', left: -18, top: 16, bottom: 16, width: 40, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', pointerEvents: 'none', zIndex: 2 }}>
      {Array.from({ length: RINGS }, (_, i) => (
        <div key={i} style={{ height: 14, borderRadius: 999, background: 'linear-gradient(#a9c9ea, #3f7cc0 55%, #1b4a7c)', border: `2px solid ${COVER_DARK}`, boxShadow: '0 2px 2px rgba(0,0,0,.25), inset 22px 0 0 -8px rgba(20,40,70,.55)' }} />
      ))}
    </div>
  );
}

/**
 * Chrome for the colouring studio: top bar, then a spiral notebook. On the page: the mascot (who talks to the child)
 * with the sample picture at the right, the picture to colour, and the pencil box along the bottom edge.
 * Landscape (a phone held sideways, a tablet, a desktop): the mascot and sample move to a column at the right of the picture, since height is the scarce axis.
 */
export function NotebookFrame({ ratio, title, backTo, coins, undo, redo, canUndo, canRedo, onSave, canvas, sample, pencils, eraser, children }: {
  /** Canvas width / height. */
  ratio: number;
  title: string;
  backTo: string;
  coins: number;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onSave: () => void;
  canvas: ReactNode;
  /** Sample picture, shown large at the page's right (omitted when there is none). */
  sample?: ReactNode;
  /** The pencil box; a function gets where it sits: along the bottom, or in a column at the left (an upright phone). */
  pencils: ReactNode | ((place: 'bottom' | 'left') => ReactNode);
  /** The rubber button, in the page's top left corner. */
  eraser?: ReactNode;
  children?: ReactNode;
}) {
  const { mascot, sprite, state } = useCompanion();
  const vp = useViewport();
  const narrow = vp.w < 560;
  const btn = vp.short || narrow ? 40 : 50;
  const side = vp.w > vp.h; // landscape: name and sample at the right of the picture; portrait: a header above it
  const phonePortrait = vp.compact && !side; // an upright phone has no room for the mascot
  const mascotSize = side ? Math.max(56, Math.min(150, Math.round(vp.h * 0.2))) : 170;
  const mascotEl = <Mascot mascot={mascot} sprite={sprite} size={mascotSize} talking={state.activity === 'TALKING'} />;
  const head = (
    <div
      style={side
        ? { gridArea: 'head', position: 'relative', containerType: 'size', minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', alignItems: 'center' }
        : { gridArea: 'head', display: 'flex', flexDirection: 'row', alignItems: 'flex-start', justifyContent: phonePortrait ? 'flex-end' : 'space-between', gap: 10, minWidth: 0 }}
    >
      <h1 style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' }}>{title}</h1>
      {!side && eraser && <div style={{ flex: '0 0 auto', alignSelf: 'flex-start', marginRight: 'auto' }}>{eraser}</div>}
      {/* landscape: the sample starts level with the picture and the mascot stands under it, so they never meet the pencils */}
      {side ? (
        <>
          {sample}
          <div style={{ position: 'absolute', bottom: 0, left: '50%', transform: 'translateX(-50%)' }}>{mascotEl}</div>
        </>
      ) : (
        <>
          {!phonePortrait && <div style={{ flex: 1, minWidth: 0, display: 'flex', justifyContent: 'center', alignItems: 'flex-start' }}>{mascotEl}</div>}
          {sample}
        </>
      )}
    </div>
  );
  return (
    <Page bg="clouds" fit>
      <div className="topbar" style={{ gap: narrow ? 6 : 10 }}>
        <BackButton to={backTo} />
        <div style={{ flex: 1 }} />
        <RoundBtn icon="undo" label="Hoàn tác" size={btn} disabled={!canUndo} onClick={undo} />
        <RoundBtn icon="redo" label="Làm lại" size={btn} disabled={!canRedo} onClick={redo} />
        <button type="button" className="btn mint" onClick={onSave} style={{ minHeight: btn, padding: '0 14px', fontSize: narrow ? 15 : undefined }}>Xong ✓</button>
        {!narrow && <CoinBadge amount={coins} />}
      </div>
      <div style={{ flex: '1 1 0', minHeight: 0, display: 'flex', justifyContent: 'center', padding: phonePortrait ? '6px 12px 14px 0' : '6px 16px 14px 26px', marginLeft: phonePortrait ? -20 : undefined /* the page's own side padding: the notebook runs to the screen's left edge */ }}>
        <div style={{ position: 'relative', width: '100%', maxWidth: 940, height: '100%' }}>
        {!phonePortrait && <Spiral />}
        <div
          style={{
            position: 'relative', width: '100%', height: '100%', boxSizing: 'border-box', background: phonePortrait ? '#fff' : 'linear-gradient(90deg, #e6ecf3 0, #fff 26px)',
            borderRadius: 10, borderTop: `6px solid ${COVER}`, borderRight: `9px solid ${COVER}`, borderBottom: `9px solid ${COVER}`, boxShadow: '10px 12px 0 rgba(120,130,150,.35)',
            display: 'grid', gap: 8, padding: phonePortrait ? '12px 10px 0 0' : '12px 14px 0 30px', overflow: 'hidden',
            gridTemplateAreas: side ? '"canvas head" "pencils pencils"' : phonePortrait ? '"pencils head" "pencils canvas"' : '"head" "canvas" "pencils"',
            gridTemplateColumns: side ? 'minmax(0, 1fr) min(34%, 230px)' : phonePortrait ? '56px minmax(0, 1fr)' : 'minmax(0, 1fr)',
            gridTemplateRows: side ? 'minmax(0, 1fr) auto' : phonePortrait ? 'auto minmax(0, 1fr)' : 'auto minmax(0, 1fr) auto',
          }}
        >
          {head}
          {side && eraser && <div style={{ position: 'absolute', top: 12, left: 38, zIndex: 3 }}>{eraser}</div>}
          <div style={{ gridArea: 'canvas', minHeight: 0, position: 'relative', containerType: 'size' }}>
            {/* absolutely filled, so the picture's percentage height is definite whatever the grid row resolves to */}
            <div style={{ position: 'absolute', inset: 0, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
              {/* dashed frame: where the picture ends. An outline, so it adds no size and the picture keeps its ratio */}
              <div style={{ width: `min(100cqw, calc(100cqh * ${ratio}))`, aspectRatio: String(ratio), outline: '3px dashed #8f9bb8', outlineOffset: 3, borderRadius: 4 }}>{canvas}</div>
            </div>
          </div>
          {phonePortrait ? (
            // a column flush with the page's left edge (no spiral on a phone): the pencils lie with their tips to the right, bodies running off the page
            <div style={{ gridArea: 'pencils', position: 'relative', zIndex: 1 }}>{typeof pencils === 'function' ? pencils('left') : pencils}</div>
          ) : (
            <div style={{ gridArea: 'pencils' }}>{typeof pencils === 'function' ? pencils('bottom') : pencils}</div>
          )}
        </div>
        </div>
      </div>
      {children}
    </Page>
  );
}
