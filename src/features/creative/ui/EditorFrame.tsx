import type { ReactNode } from 'react';
import { BackButton, CoinBadge, Page } from '@/shared/components/ui';
import { RoundBtn, panelStyle } from '@/features/dollhouse/ui/theme';
import { Mascot } from '@/features/companion/components/Mascot';
import { useCompanion } from '@/features/companion/CompanionProvider';
import { useViewport } from '@/shared/hooks/useViewport';

/**
 * Shared chrome for the creative editors: top bar, canvas card, tool panel, overlays. No page scroll.
 * Phone held sideways: tools move to a column beside the canvas (height is the scarce axis).
 */
export function EditorFrame({ ratio, title, backTo, coins, undo, redo, canUndo, canRedo, onSave, canvas, controls, holding, children }: {
  /** Badge shown over the canvas (the tool and colour the child holds). */
  holding?: ReactNode;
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
  controls: ReactNode;
  children?: ReactNode;
}) {
  const { mascot, sprite, state } = useCompanion();
  const vp = useViewport();
  const narrow = vp.w < 560;
  const btn = vp.short || narrow ? 40 : 50;
  const side = vp.short;
  const card = (
    <div style={{ ...panelStyle, flex: '0 1 auto', height: '100%', aspectRatio: String(ratio), maxWidth: '100%', padding: 6, overflow: 'hidden', position: 'relative' }}>{canvas}{holding}</div>
  );
  return (
    <Page bg="clouds" fit>
      <div className="topbar" style={{ gap: narrow ? 6 : 10 }}>
        <BackButton to={backTo} />
        {!narrow && <Mascot mascot={mascot} sprite={sprite} size={vp.short ? 52 : 72} talking={state.activity === 'TALKING'} />}
        <h1 className="title" style={{ flex: 1, minWidth: 0, fontSize: 'clamp(18px, 4vw, 32px)', textAlign: 'left', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</h1>
        <RoundBtn icon="undo" label="Hoàn tác" size={btn} disabled={!canUndo} onClick={undo} />
        <RoundBtn icon="redo" label="Làm lại" size={btn} disabled={!canRedo} onClick={redo} />
        <button type="button" className="btn mint" onClick={onSave} style={{ minHeight: btn, padding: '0 14px', fontSize: narrow ? 15 : undefined }}>Xong ✓</button>
        {!narrow && <CoinBadge amount={coins} />}
      </div>
      {side ? (
        <div style={{ flex: '1 1 0', minHeight: 0, display: 'flex', gap: 10, padding: '4px 0' }}>
          <div style={{ flex: '1 1 0', minWidth: 0, display: 'flex', justifyContent: 'center' }}>{card}</div>
          <div style={{ ...panelStyle, width: 'min(46vw, 420px)', padding: 8, display: 'grid', gap: 6, alignContent: 'start', overflowY: 'auto' }}>{controls}</div>
        </div>
      ) : (
        <>
          <div style={{ flex: '1 1 0', minHeight: 0, display: 'flex', justifyContent: 'center', padding: '6px 0' }}>{card}</div>
          <div style={{ ...panelStyle, padding: narrow ? 8 : 12, display: 'grid', gap: narrow ? 6 : 10, flex: '0 0 auto', maxHeight: '40dvh', overflowY: 'auto' }}>{controls}</div>
        </>
      )}
      {children}
    </Page>
  );
}
