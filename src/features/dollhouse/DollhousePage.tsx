import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { selectActiveChild, useProfileStore } from '@/features/onboarding/profileStore';
import { useEconomyStore } from '@/features/economy/economyStore';
import { findFurniture, type FurnitureCategory, type FurnitureItem } from '@/features/shop/catalog';
import { useCompanion } from '@/features/companion/CompanionProvider';
import { useViewport } from '@/shared/hooks/useViewport';
import { useDollhouseStore } from './stores/dollhouseStore';
import { useFavorites } from './stores/favoritesStore';
import { ROOM_NAMES } from './house';
import { findRoom } from './camera/cameraMath';
import { FurnitureThumb } from './components/FurnitureThumb';
import { captureHandle } from './components/DollhouseCanvas';
import { ColorPanel, FurniturePanel, SurfacePanel, ToolRail, type RailTab } from './ui/panels';
import { Icon } from './ui/icons';
import { RoundBtn, T, panelStyle } from './ui/theme';
import { templateFor } from './templates';
import type { RoomStyle } from './types';

const DollhouseCanvas = lazy(() => import('./components/DollhouseCanvas'));

interface Toast { id: number; text: string; action?: { label: string; run: () => void } }
let toastSeq = 0;

export default function DollhousePage() {
  const nav = useNavigate();
  const child = useProfileStore(selectActiveChild)!;
  const owned = useEconomyStore((s) => s.inventory[child.id]) ?? [];
  const { emit } = useCompanion();
  const vp = useViewport();
  const st = useDollhouseStore();
  const { camera, house, placements, selectedInstanceId, notice, drag } = st;
  const favorites = useFavorites((s) => s.byChild[child.id]) ?? [];
  const toggleFav = useFavorites((s) => s.toggle);

  const [tab, setTab] = useState<RailTab>('furniture');
  const [category, setCategory] = useState<FurnitureCategory>('bed');
  const [panelOpen, setPanelOpen] = useState(true);
  const [menu, setMenu] = useState(false);
  const [confirm, setConfirm] = useState<'template' | 'clear' | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const phone = vp.w < 700 && vp.h > vp.w; // phone held upright
  const short = vp.short; // phone held sideways
  const compact = phone || short;
  const inRoom = camera.mode === 'ROOM';

  const say = (text: string, action?: Toast['action']) => setToast({ id: ++toastSeq, text, action });

  // Load this child's saved layout (first visit furnishes rooms from templates); autosave on change and when leaving.
  useEffect(() => {
    // make sure the free starter set (incl. items added in newer versions) is owned before furnishing rooms from templates
    useEconomyStore.getState().initChild(child.id, child.ownedMascots);
    useDollhouseStore.getState().load(child.id, useEconomyStore.getState().inventory[child.id] ?? []);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsub = useDollhouseStore.subscribe((s, prev) => {
      if (s.dirty && (s.placements !== prev.placements || s.roomStyles !== prev.roomStyles)) {
        clearTimeout(timer);
        timer = setTimeout(() => useDollhouseStore.getState().persist(), 400);
      }
    });
    const flush = () => useDollhouseStore.getState().persist();
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', flush);
    return () => {
      clearTimeout(timer);
      unsub();
      flush();
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', flush);
    };
  }, [child.id, child.ownedMascots]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => useDollhouseStore.setState((s) => (s.notice?.id === notice.id ? { notice: null } : s)), 2600);
    return () => clearTimeout(t);
  }, [notice]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast((c) => (c?.id === toast.id ? null : c)), toast.action ? 5000 : 2600);
    return () => clearTimeout(t);
  }, [toast]);

  // Tell the camera how much of the bottom edge the panel covers so the room stays in the clear area.
  useEffect(() => {
    const el = panelRef.current;
    if (!inRoom || !el || !panelOpen) {
      useDollhouseStore.getState().setBottomInset(0);
      return;
    }
    const ro = new ResizeObserver(() => useDollhouseStore.getState().setBottomInset(el.offsetHeight + 16));
    ro.observe(el);
    return () => {
      ro.disconnect();
      useDollhouseStore.getState().setBottomInset(0);
    };
  }, [inRoom, panelOpen, tab, compact]);

  const selected = placements.find((p) => p.instanceId === selectedInstanceId);
  const selectedItem = selected ? findFurniture(selected.furnitureId) : undefined;
  const room = camera.selectedRoomId ? findRoom(house, camera.selectedRoomId) : undefined;
  const style: RoomStyle | undefined = room ? (st.roomStyles[room.id] ?? { wallColorId: room.wallColorId, wallpaperId: null, floorMaterialId: room.floorMaterialId }) : undefined;

  const pick = (item: FurnitureItem) => {
    if (!owned.includes(item.id)) {
      say(`${item.name} cần mua ở cửa hàng (⭐ ${item.price} xu).`, { label: 'Đến cửa hàng', run: () => nav('/shop') });
      return;
    }
    if (st.placeFromInventory(item.id, true)) emit('FURNITURE_PLACED');
  };
  const useTab = (t: RailTab) => {
    setTab(t);
    setPanelOpen(true);
  };

  const capture = async () => {
    const url = captureHandle.png?.();
    if (!url) return say('Chưa chụp được ảnh, bé thử lại nhé!');
    try {
      const blob = await (await fetch(url)).blob();
      const file = new File([blob], `phong-cua-${child.displayName}.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Phòng của bé' });
        return say('Đã chia sẻ ảnh phòng!');
      }
    } catch {
      /* sharing cancelled or unsupported: fall back to a download */
    }
    const a = document.createElement('a');
    a.href = url;
    a.download = `phong-cua-${child.displayName}.png`;
    a.click();
    say('Đã chụp ảnh phòng — ảnh nằm trong thư mục Tải xuống.');
  };

  const cardSize = short ? 56 : phone ? 80 : 96;
  const panelBase = { ...panelStyle } as const;
  const railW = short ? 64 : 92;

  // ───────────────────────── panels ─────────────────────────
  const content = useMemo(() => {
    if (!room || !style) return null;
    if (tab === 'color') return <ColorPanel item={selectedItem} colorId={selected?.colorVariantId} compact={compact} onColor={(id) => st.recolorSelected(id)} />;
    if (tab === 'surface') return <SurfacePanel style={style} size={compact ? 48 : 64} compact={compact} onStyle={(p) => st.setRoomStyle(room.id, p)} />;
    return (
      <FurniturePanel tab={tab} category={category} onCategory={setCategory} owned={owned} selectedId={selectedItem?.id} favorites={favorites} cardSize={cardSize} compact={compact} onPick={pick} onFavorite={(id) => toggleFav(child.id, id)} />
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room, style, tab, category, owned.join(','), favorites.join(','), selectedItem?.id, selected?.colorVariantId, compact, cardSize]);

  const title = !inRoom ? 'Ngôi nhà của bé' : room ? `${ROOM_NAMES[room.type]}` : '';
  const top = 'calc(var(--safe-top) + 12px)';

  return (
    <main style={{ position: 'fixed', inset: 0, background: 'linear-gradient(180deg,#fde8dc 0%,#fbdce6 55%,#f6dff0 100%)', overflow: 'hidden', color: T.ink }}>
      <Suspense fallback={<div style={{ display: 'grid', placeItems: 'center', height: '100%', fontSize: 28, fontWeight: 800 }}>Đang dựng ngôi nhà…</div>}>
        <DollhouseCanvas />
      </Suspense>

      {/* ───── top bar ───── */}
      <div style={{ position: 'absolute', top, left: 12, right: 12, display: 'flex', justifyContent: 'space-between', gap: 8, pointerEvents: 'none', alignItems: 'center' }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', pointerEvents: 'auto', minWidth: 0 }}>
          <RoundBtn icon="back" label={inRoom ? 'Quay lại ngôi nhà' : 'Về trò chơi'} size={compact ? 42 : 58} tint={T.pinkDeep} onClick={() => (inRoom ? st.goBack() : nav('/games'))} />
          <span style={{ ...panelBase, padding: compact ? '8px 14px' : '12px 26px', fontWeight: 800, fontSize: compact ? 16 : 22, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>{title}</span>
        </div>
        {inRoom && (
          <div style={{ display: 'flex', gap: compact ? 6 : 10, pointerEvents: 'auto', position: 'relative' }}>
            <RoundBtn icon="undo" label="Hoàn tác" size={compact ? 40 : 56} disabled={st.past.length === 0} onClick={st.undo} />
            <RoundBtn icon="redo" label="Làm lại" size={compact ? 40 : 56} disabled={st.future.length === 0} onClick={st.redo} />
            <RoundBtn icon="camera" label="Chụp ảnh phòng" size={compact ? 40 : 56} tint="#4a90e2" onClick={capture} />
            <RoundBtn icon="gear" label="Cài đặt phòng" size={compact ? 40 : 56} tint={T.pinkDeep} active={menu} onClick={() => setMenu((m) => !m)} />
            {menu && room && (
              <>
                <button type="button" aria-label="Đóng menu" onClick={() => { setMenu(false); setConfirm(null); }} style={{ position: 'fixed', inset: 0, background: 'none', border: 0, zIndex: 5 }} />
                <div role="menu" style={{ ...panelBase, position: 'absolute', right: 0, top: compact ? 52 : 64, zIndex: 6, padding: 10, display: 'grid', gap: 6, minWidth: 250 }}>
                  <MenuItem icon="check" label="Lưu phòng" onClick={() => { st.persist(); setMenu(false); say('Đã lưu phòng của bé ✓'); }} />
                  <MenuItem icon="layers" label={confirm === 'template' ? 'Bấm lần nữa để xếp lại theo mẫu' : `Xếp theo mẫu ${templateFor(room.type)?.name ?? ''}`} danger={confirm === 'template'} onClick={() => { if (confirm !== 'template') return setConfirm('template'); st.applyTemplate(room.id, owned); setConfirm(null); setMenu(false); say('Đã xếp phòng theo mẫu!'); }} />
                  <MenuItem icon="trash" label={confirm === 'clear' ? 'Bấm lần nữa để dọn sạch phòng' : 'Dọn sạch phòng'} danger={confirm === 'clear'} onClick={() => { if (confirm !== 'clear') return setConfirm('clear'); st.clearRoom(room.id); setConfirm(null); setMenu(false); say('Phòng đã được dọn sạch (đồ vẫn còn trong túi).'); }} />
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* ───── zoom / rotate rail ───── */}
      <div style={{ position: 'absolute', right: 12, top: phone ? 120 : '34%', transform: phone ? undefined : 'translateY(-50%)', ...panelBase, borderRadius: 30, padding: 6, display: 'grid', gap: 4 }}>
        <RoundBtn icon="plus" label="Phóng to" size={compact ? 44 : 54} onClick={() => st.zoomBy(1.25)} style={{ boxShadow: 'none' }} />
        <RoundBtn icon="minus" label="Thu nhỏ" size={compact ? 44 : 54} onClick={() => st.zoomBy(0.8)} style={{ boxShadow: 'none' }} />
        <RoundBtn icon="rotate" label="Xoay phòng 90 độ" size={compact ? 44 : 54} onClick={() => st.rotateCamera(1)} style={{ boxShadow: 'none' }} />
        <RoundBtn icon="rotate" label="Xoay phòng ngược lại 90 độ" size={compact ? 44 : 54} onClick={() => st.rotateCamera(-1)} style={{ boxShadow: 'none', transform: 'scaleX(-1)' }} />
      </div>

      {/* ───── house view ───── */}
      {!inRoom && (
        <>
          <div style={{ position: 'absolute', left: 12, top: phone ? 76 : 100, display: 'grid', gap: 10 }}>
            {[...house.floors].reverse().map((f) => (
              <button key={f.id} type="button" disabled={!f.unlocked} onClick={() => st.enterRoom(f.rooms[0].id)} aria-label={`Vào ${ROOM_NAMES[f.rooms[0].type]} ở tầng ${f.level}`} style={{ ...panelBase, borderRadius: 24, padding: compact ? '10px 14px' : '14px 20px', display: 'flex', alignItems: 'center', gap: 10, fontWeight: 800, fontSize: compact ? 15 : 18, color: T.ink, cursor: 'pointer', textAlign: 'left' }}>
                <Icon name="home" size={compact ? 22 : 26} style={{ color: T.pinkDeep }} />
                <span>Tầng {f.level}<br /><span style={{ color: T.soft, fontSize: compact ? 12 : 14 }}>{ROOM_NAMES[f.rooms[0].type]}</span></span>
              </button>
            ))}
          </div>
          <p style={{ ...panelBase, position: 'absolute', bottom: 'calc(var(--safe-bottom) + 18px)', left: '50%', transform: 'translateX(-50%)', margin: 0, padding: '12px 24px', fontWeight: 800, fontSize: compact ? 16 : 20, width: 'max-content', maxWidth: '92vw', textAlign: 'center' }}>Chạm vào một tầng để vào phòng nhé!</p>
        </>
      )}

      {/* ───── room view: tool rail + bottom panel ───── */}
      {inRoom && room && style && (
        <>
          {!phone && (
            <div style={{ ...panelBase, position: 'absolute', left: 12, top: short ? 70 : 96, width: railW, padding: 6 }}>
              <ToolRail tab={tab} onTab={useTab} layout="rail" compact={short} />
            </div>
          )}

          {selected && selectedItem && !drag && (
            <div className="pop" style={{ ...panelBase, position: 'absolute', ...(short ? { top: 66, left: '50%', transform: 'translateX(-50%)' } : { left: phone ? 8 : railW + 28, right: phone ? 8 : undefined, bottom: panelOpen ? (panelRef.current?.offsetHeight ?? 220) + 28 : 24 }), padding: compact ? '8px 10px' : '10px 16px', display: 'flex', alignItems: 'center', gap: compact ? 8 : 14, flexWrap: 'wrap', justifyContent: 'center', maxWidth: phone ? undefined : 'calc(100vw - 260px)' }}>
              <FurnitureThumb furnitureId={selectedItem.id} variantId={selected.colorVariantId} size={compact ? 44 : 60} />
              <strong style={{ fontSize: compact ? 14 : 17 }}>{selectedItem.name}</strong>
              <div style={{ display: 'flex', gap: compact ? 8 : 12 }}>
                <Action icon="trash" label="Xóa" onClick={() => st.stowSelected()} compact={compact} short={short} />
                <Action icon="copy" label="Nhân bản" onClick={() => { if (!st.duplicateSelected(owned)) st.notify('Chưa nhân bản được món này.'); }} compact={compact} short={short} />
                {!selectedItem.mount && <Action icon="rotate" label="Xoay 90°" onClick={() => st.rotateSelected()} compact={compact} short={short} />}
                <Action icon="palette" label="Đổi màu" onClick={() => useTab('color')} compact={compact} short={short} />
              </div>
            </div>
          )}

          <div ref={panelRef} style={{ ...panelBase, position: 'absolute', left: phone ? 0 : railW + 24, right: phone ? 0 : 12, bottom: phone ? 0 : 12, borderRadius: phone ? '28px 28px 0 0' : 28, padding: compact ? '8px 10px calc(var(--safe-bottom) + 8px)' : '12px 16px', display: panelOpen ? 'grid' : 'none', gap: 4, maxHeight: phone ? '46vh' : undefined }}>
            {phone && <ToolRail tab={tab} onTab={useTab} layout="row" compact />}
            {phone && (
              <button type="button" aria-label="Thu gọn bảng" onClick={() => setPanelOpen(false)} style={{ position: 'absolute', right: 10, top: -14, width: 34, height: 34, borderRadius: '50%', border: 0, background: '#fff', boxShadow: T.shadow, color: T.ink, display: 'grid', placeItems: 'center', padding: 0 }}><Icon name="close" size={18} /></button>
            )}
            {content}
          </div>
          {!panelOpen && (
            <RoundBtn icon="layers" label="Mở kho đồ" size={54} onClick={() => setPanelOpen(true)} style={{ position: 'absolute', left: '50%', bottom: 'calc(var(--safe-bottom) + 14px)', transform: 'translateX(-50%)' }} />
          )}
        </>
      )}

      {/* ───── toasts ───── */}
      {(toast || notice) && (
        <div role="status" className="pop" style={{ ...panelBase, position: 'absolute', top: phone ? 66 : 84, left: '50%', transform: 'translateX(-50%)', padding: '10px 20px', fontWeight: 800, fontSize: compact ? 15 : 19, background: '#fff0f6', maxWidth: '92vw', textAlign: 'center', display: 'flex', gap: 12, alignItems: 'center', zIndex: 8 }}>
          <span>{toast?.text ?? notice?.text}</span>
          {toast?.action && <button type="button" className="btn mint" style={{ minHeight: 40, padding: '4px 16px', fontSize: 16 }} onClick={() => { toast.action!.run(); setToast(null); }}>{toast.action.label}</button>}
        </div>
      )}
    </main>
  );
}

function MenuItem({ icon, label, onClick, danger }: { icon: string; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" role="menuitem" onClick={onClick} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', borderRadius: 18, border: 0, background: danger ? '#ffe3ec' : '#faf4f7', color: danger ? T.pinkDeep : T.ink, fontWeight: 800, fontSize: 16, textAlign: 'left', cursor: 'pointer' }}>
      <Icon name={icon} size={22} />{label}
    </button>
  );
}

function Action({ icon, label, onClick, compact, short }: { icon: string; label: string; onClick: () => void; compact?: boolean; short?: boolean }) {
  return (
    <div style={{ display: 'grid', justifyItems: 'center', gap: 2 }}>
      <RoundBtn icon={icon} label={label} size={compact ? 44 : 52} onClick={onClick} />
      {!short && <span style={{ fontSize: compact ? 11 : 12, fontWeight: 800, color: T.soft, whiteSpace: 'nowrap' }}>{label}</span>}
    </div>
  );
}
