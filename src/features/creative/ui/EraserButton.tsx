import { EraserIcon } from './ToolIcons';

/**
 * The rubber on the page. Like a pencil in the box it is lifted out when chosen (and shown big, with a shadow);
 * press it again, or a pencil, to put it back and colour.
 */
export function EraserButton({ active, onClick, size = 56 }: { active: boolean; onClick: () => void; size?: number }) {
  return (
    <button
      type="button" aria-pressed={active} aria-label="Cục tẩy" title="Tẩy" onClick={onClick}
      style={{ width: size, height: size, flex: '0 0 auto', display: 'grid', placeItems: 'center', padding: 0, borderRadius: 18, background: active ? 'transparent' : '#fff', border: `3px solid ${active ? 'transparent' : '#fff'}`, boxShadow: active ? 'none' : '0 3px 10px rgba(0,0,0,.25)', cursor: 'pointer', transition: 'transform .14s' }}
    >
      <span style={{ display: 'grid', placeItems: 'center', transform: active ? 'translateY(-8px) rotate(-8deg) scale(1.45)' : undefined, transition: 'transform .14s', filter: active ? 'drop-shadow(0 4px 3px rgba(60,30,50,.35))' : undefined }}>
        <EraserIcon size={Math.round(size * 0.72)} />
      </span>
    </button>
  );
}
