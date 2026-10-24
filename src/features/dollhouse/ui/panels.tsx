import { useMemo } from 'react';
import { FURNITURE_CATEGORIES, PASTEL, furnitureCatalog, type FurnitureCategory, type FurnitureItem } from '@/features/shop/catalog';
import { FurnitureThumb } from '../components/FurnitureThumb';
import { floorMaterials, swatchUrl, wallColors, wallpapers } from '../materials';
import type { RoomStyle } from '../types';
import { Chip, T } from './theme';
import { Icon } from './icons';

export type RailTab = 'color' | 'furniture' | 'decor' | 'surface' | 'favorites';
export const RAIL: { id: RailTab; label: string; icon: string }[] = [
  { id: 'color', label: 'Tô màu', icon: 'brush' },
  { id: 'furniture', label: 'Nội thất', icon: 'armchair' },
  { id: 'decor', label: 'Trang trí', icon: 'plant' },
  { id: 'surface', label: 'Sàn & tường', icon: 'grid' },
  { id: 'favorites', label: 'Yêu thích', icon: 'heart' },
];
const DECOR_CATEGORIES: FurnitureCategory[] = ['decor', 'plant', 'plush'];
/** Item whose picture stands for each category tab. */
const CATEGORY_ICON: Record<FurnitureCategory, string> = { bed: 'bed', storage: 'wardrobe', seating: 'chair', lamp: 'lamp', rug: 'rug-flower', decor: 'frame', plant: 'plant', plush: 'teddy' };

/** Left rail (iPad / landscape) or tab row (phone portrait). */
export function ToolRail({ tab, onTab, layout, compact }: { tab: RailTab; onTab: (t: RailTab) => void; layout: 'rail' | 'row'; compact?: boolean }) {
  const vertical = layout === 'rail';
  return (
    <nav aria-label="Công cụ" style={{ display: 'flex', flexDirection: vertical ? 'column' : 'row', gap: vertical ? 4 : 2, justifyContent: 'space-around' }}>
      {RAIL.map((r) => {
        const on = tab === r.id;
        return (
          <button key={r.id} type="button" onClick={() => onTab(r.id)} aria-pressed={on} aria-label={r.label} style={{ display: 'grid', justifyItems: 'center', gap: 2, padding: vertical ? (compact ? '8px 4px' : '10px 6px') : '6px 4px', minWidth: vertical ? 0 : 56, flex: vertical ? '0 0 auto' : 1, border: 0, borderRadius: 20, background: on ? T.blue : 'transparent', color: on ? '#4a6fd8' : T.soft, cursor: 'pointer' }}>
            <Icon name={r.icon} size={compact ? 24 : 30} />
            {!(vertical && compact) && <span style={{ fontSize: compact ? 11 : 12, fontWeight: 800, textAlign: 'center', lineHeight: 1.1 }}>{r.label}</span>}
          </button>
        );
      })}
    </nav>
  );
}

function ItemCard({ item, owned, selected, favorite, size, onPick, onFavorite }: { item: FurnitureItem; owned: boolean; selected: boolean; favorite: boolean; size: number; onPick: () => void; onFavorite: () => void }) {
  return (
    <div style={{ position: 'relative', flex: '0 0 auto' }}>
      <button type="button" onClick={onPick} aria-label={owned ? `Đặt ${item.name}` : `${item.name} — cần mua, ${item.price} xu`} style={{ width: size, height: size + 30, borderRadius: 22, border: `4px solid ${selected ? T.pink : '#fff'}`, background: selected ? '#fff4f8' : '#fffaf7', boxShadow: '0 3px 0 #ecdde4', display: 'grid', justifyItems: 'center', alignContent: 'center', gap: 2, padding: 4, cursor: 'pointer', opacity: owned ? 1 : 0.72 }}>
        <span style={{ display: 'grid', placeItems: 'center', width: size - 22, height: size - 22, borderRadius: '50%', background: 'radial-gradient(circle, #ffe3ec 0%, #fff3ee 72%, transparent 73%)' }}>
          <FurnitureThumb furnitureId={item.id} size={size - 28} />
        </span>
        <span style={{ fontSize: size < 84 ? 11 : 12, fontWeight: 800, color: T.ink, lineHeight: 1.1, textAlign: 'center', maxWidth: size - 8, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{item.name}</span>
      </button>
      {!owned && (
        <span style={{ position: 'absolute', left: 6, top: 6, display: 'inline-flex', alignItems: 'center', gap: 3, background: '#fff', color: T.pinkDeep, borderRadius: 999, padding: '2px 8px', fontWeight: 800, fontSize: 12, boxShadow: '0 2px 0 #ecdde4' }}>
          <Icon name="lock" size={12} />{item.price}
        </span>
      )}
      <button type="button" onClick={onFavorite} aria-label={favorite ? `Bỏ yêu thích ${item.name}` : `Yêu thích ${item.name}`} aria-pressed={favorite} style={{ position: 'absolute', right: 4, top: 4, width: 28, height: 28, borderRadius: '50%', border: 0, background: 'rgba(255,255,255,.9)', color: favorite ? T.pinkDeep : '#c9b6c0', display: 'grid', placeItems: 'center', padding: 0 }}>
        <Icon name="heart" size={16} fill={favorite} />
      </button>
    </div>
  );
}

export function FurniturePanel({ tab, category, onCategory, owned, selectedId, favorites, onPick, onFavorite, cardSize, compact }: { tab: 'furniture' | 'decor' | 'favorites'; category: FurnitureCategory; onCategory: (c: FurnitureCategory) => void; owned: string[]; selectedId?: string; favorites: string[]; onPick: (item: FurnitureItem) => void; onFavorite: (id: string) => void; cardSize: number; compact?: boolean }) {
  const cats = tab === 'decor' ? FURNITURE_CATEGORIES.filter((c) => DECOR_CATEGORIES.includes(c.id)) : FURNITURE_CATEGORIES;
  const active = cats.some((c) => c.id === category) ? category : cats[0].id;
  const items = useMemo(() => (tab === 'favorites' ? furnitureCatalog.filter((f) => favorites.includes(f.id)) : furnitureCatalog.filter((f) => f.category === active)), [tab, favorites, active]);
  return (
    <div style={{ display: 'grid', gap: compact ? 6 : 10, minWidth: 0 }}>
      {tab !== 'favorites' && (
        <div role="tablist" aria-label="Danh mục" style={{ display: 'flex', gap: 4, overflowX: 'auto', paddingBottom: 2 }}>
          {cats.map((c) => (
            <Chip key={c.id} active={active === c.id} compact={compact} onClick={() => onCategory(c.id)}>
              {!compact && <FurnitureThumb furnitureId={CATEGORY_ICON[c.id]} size={30} />}
              {c.name}
            </Chip>
          ))}
        </div>
      )}
      <div style={{ display: 'flex', gap: compact ? 8 : 12, overflowX: 'auto', padding: '4px 4px 8px', minHeight: cardSize + 46 }}>
        {items.length === 0 && <p className="subtitle" style={{ alignSelf: 'center', textAlign: 'left' }}>{tab === 'favorites' ? 'Chạm vào ♥ trên món đồ để thêm vào đây nhé!' : 'Chưa có món nào.'}</p>}
        {items.map((it) => (
          <ItemCard key={it.id} item={it} owned={owned.includes(it.id)} selected={selectedId === it.id} favorite={favorites.includes(it.id)} size={cardSize} onPick={() => onPick(it)} onFavorite={() => onFavorite(it.id)} />
        ))}
      </div>
    </div>
  );
}

/** "Tô màu": palette for the selected item. */
export function ColorPanel({ item, colorId, onColor, compact }: { item?: FurnitureItem; colorId?: string; onColor: (id: string) => void; compact?: boolean }) {
  if (!item) return <p className="subtitle" style={{ textAlign: 'left', padding: '12px 8px' }}>Chạm vào một món đồ trong phòng để tô màu cho nó nhé!</p>;
  const colors = item.colors.length ? item.colors : PASTEL;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: compact ? '4px 4px 8px' : '8px 8px 12px', overflowX: 'auto' }}>
      <div style={{ display: 'grid', justifyItems: 'center', flex: '0 0 auto' }}>
        <FurnitureThumb furnitureId={item.id} variantId={colorId} size={compact ? 64 : 84} />
        <strong style={{ fontSize: 13, color: T.ink }}>{item.name}</strong>
      </div>
      <div role="radiogroup" aria-label="Màu" style={{ display: 'flex', gap: compact ? 8 : 12, flex: '0 0 auto' }}>
        {colors.map((c) => (
          <button key={c.id} type="button" role="radio" aria-checked={colorId === c.id} aria-label={`Màu ${c.name}`} onClick={() => onColor(c.id)} style={{ width: compact ? 44 : 56, height: compact ? 44 : 56, borderRadius: '50%', border: colorId === c.id ? `5px solid ${T.ink}` : '4px solid #fff', background: c.hex, boxShadow: T.shadow, cursor: 'pointer', flex: '0 0 auto' }} />
        ))}
      </div>
    </div>
  );
}

const Swatch = ({ src, hex, label, active, onClick, size }: { src?: string; hex?: string; label: string; active: boolean; onClick: () => void; size: number }) => (
  <button type="button" onClick={onClick} aria-pressed={active} aria-label={label} style={{ display: 'grid', justifyItems: 'center', gap: 3, border: 0, background: 'none', padding: 0, flex: '0 0 auto', cursor: 'pointer' }}>
    <span style={{ width: size, height: size, borderRadius: 18, border: active ? `5px solid ${T.ink}` : '4px solid #fff', boxShadow: T.shadow, background: src ? `url(${src}) center / cover` : hex, display: 'grid', placeItems: 'center', color: '#fff' }}>{active && <Icon name="check" size={size * 0.42} />}</span>
    <span style={{ fontSize: 11, fontWeight: 800, color: T.ink, maxWidth: size + 8, textAlign: 'center', lineHeight: 1.1 }}>{label}</span>
  </button>
);

/** "Sàn & tường": wall colours, wallpapers and floors. */
export function SurfacePanel({ style, onStyle, size, compact }: { style: RoomStyle; onStyle: (patch: Partial<RoomStyle>) => void; size: number; compact?: boolean }) {
  const section = (title: string, children: React.ReactNode) => (
    <div style={{ display: 'grid', gap: 4, flex: '0 0 auto' }}>
      <strong style={{ fontSize: compact ? 13 : 15, color: T.ink }}>{title}</strong>
      <div style={{ display: 'flex', gap: compact ? 8 : 12 }}>{children}</div>
    </div>
  );
  return (
    <div style={{ display: 'flex', gap: compact ? 16 : 24, overflowX: 'auto', padding: '2px 4px 8px' }}>
      {section('Màu tường', wallColors.map((c) => <Swatch key={c.id} hex={c.hex} label={c.name} size={size} active={!style.wallpaperId && style.wallColorId === c.id} onClick={() => onStyle({ wallColorId: c.id, wallpaperId: null })} />))}
      {section('Giấy dán tường', wallpapers.map((w) => <Swatch key={w.id} src={swatchUrl(w.id)} hex="#eee" label={w.name} size={size} active={style.wallpaperId === w.id} onClick={() => onStyle({ wallpaperId: w.id })} />))}
      {section('Sàn', floorMaterials.map((f) => <Swatch key={f.id} src={swatchUrl(f.id)} hex={f.hex} label={f.name} size={size} active={style.floorMaterialId === f.id} onClick={() => onStyle({ floorMaterialId: f.id })} />))}
    </div>
  );
}
