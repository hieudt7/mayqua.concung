import type { MascotId } from '@/shared/lib/assets';

export type PlacementSurface = 'FLOOR' | 'WALL' | 'TABLE';
export interface PlacementRule {
  surface: PlacementSurface;
  /** Footprint in room units (x, z) at rotation 0. */
  footprint: [number, number];
  rotationStep: 90;
  allowOverlap: boolean;
  snapSize: number;
}

export type FurnitureCategory = 'bed' | 'storage' | 'seating' | 'lamp' | 'rug' | 'decor' | 'plant' | 'plush';
export const FURNITURE_CATEGORIES: { id: FurnitureCategory; name: string }[] = [
  { id: 'bed', name: 'Giường' },
  { id: 'storage', name: 'Tủ kệ' },
  { id: 'seating', name: 'Bàn ghế' },
  { id: 'lamp', name: 'Đèn' },
  { id: 'rug', name: 'Thảm' },
  { id: 'decor', name: 'Trang trí' },
  { id: 'plant', name: 'Cây xanh' },
  { id: 'plush', name: 'Thú bông' },
];

export interface FurnitureItem {
  kind: 'furniture';
  id: string;
  name: string;
  category: FurnitureCategory;
  price: number;
  /** Colour variants the child can switch between. First is default. */
  colors: { id: string; name: string; hex: string }[];
  rule: PlacementRule;
  height: number;
  /** Height of a surface other items can stand on (TABLE placement). */
  surfaceHeight?: number;
  /** WALL items: height of the item's centre above the floor, and its own height (used to clear floor furniture). */
  mount?: { y: number; h: number };
}
export interface MascotItem {
  kind: 'mascot';
  id: MascotId;
  name: string;
  price: number;
}
export type CatalogItem = FurnitureItem | MascotItem;

const SNAP = 0.25;
const palette = (names: [string, string][]) => names.map(([name, hex], i) => ({ id: `c${i}`, name, hex }));
export const PASTEL = palette([['Hồng', '#ffb3cf'], ['Xanh bạc hà', '#a6e6d2'], ['Xanh da trời', '#b3dcff'], ['Vàng', '#ffe39a'], ['Tím', '#d9b8f0'], ['Cam đào', '#ffc9a8'], ['Hồng đậm', '#f58fb4'], ['Kem', '#fff3e0']]);
const BLUE_FIRST = palette([['Xanh da trời', '#b3dcff'], ['Hồng', '#ffb3cf'], ['Xanh bạc hà', '#a6e6d2'], ['Vàng', '#ffe39a'], ['Tím', '#d9b8f0'], ['Cam đào', '#ffc9a8'], ['Hồng đậm', '#f58fb4'], ['Kem', '#fff3e0']]);
const GREEN = palette([['Xanh lá', '#8fcf8a'], ['Xanh bạc hà', '#a6e6d2'], ['Xanh đậm', '#6fbf73'], ['Vàng chanh', '#d8e88a']]);
const PLUSH = palette([['Nâu', '#d9a066'], ['Hồng', '#ffb3cf'], ['Kem', '#fff3e0'], ['Xanh da trời', '#b3dcff']]);

const floor = (id: string, name: string, category: FurnitureCategory, price: number, footprint: [number, number], height: number, extra: Partial<FurnitureItem> = {}, colors = PASTEL, allowOverlap = false): FurnitureItem => ({
  kind: 'furniture', id, name, category, price, colors, height, rule: { surface: 'FLOOR', footprint, rotationStep: 90, allowOverlap, snapSize: SNAP }, ...extra,
});

export const furnitureCatalog: FurnitureItem[] = [
  floor('bed', 'Giường hồng', 'bed', 0, [1.5, 1], 0.55),
  floor('bed-blue', 'Giường xanh', 'bed', 12, [1.5, 1], 0.55, {}, BLUE_FIRST),
  floor('bed-bear', 'Giường gấu', 'bed', 20, [1.5, 1], 0.85),
  floor('bed-bunk', 'Giường tầng', 'bed', 30, [1.5, 1], 1.35, {}, BLUE_FIRST),
  floor('wardrobe', 'Tủ quần áo', 'storage', 15, [1, 0.5], 1.5),
  floor('bookshelf', 'Kệ sách', 'storage', 15, [1, 0.4], 1.45),
  floor('nightstand', 'Tủ đầu giường', 'storage', 10, [0.5, 0.45], 0.5, { surfaceHeight: 0.5 }),
  floor('desk', 'Bàn học', 'seating', 0, [1, 0.75], 0.7, { surfaceHeight: 0.7 }),
  floor('chair', 'Ghế', 'seating', 0, [0.5, 0.5], 0.8),
  { kind: 'furniture', id: 'lamp', name: 'Đèn bàn', category: 'lamp', price: 10, colors: PASTEL, height: 0.4, rule: { surface: 'TABLE', footprint: [0.25, 0.25], rotationStep: 90, allowOverlap: true, snapSize: SNAP } },
  floor('lamp-floor', 'Đèn đứng', 'lamp', 12, [0.35, 0.35], 1.3),
  floor('rug-flower', 'Thảm hoa', 'rug', 0, [1.6, 1.6], 0.03, {}, PASTEL, true),
  floor('rug-round', 'Thảm tròn', 'rug', 8, [1.4, 1.4], 0.03, {}, BLUE_FIRST, true),
  floor('rug-rect', 'Thảm chữ nhật', 'rug', 8, [1.8, 1.1], 0.03, {}, PASTEL, true),
  { kind: 'furniture', id: 'frame', name: 'Tranh treo tường', category: 'decor', price: 8, colors: PASTEL, height: 0.8, mount: { y: 1.35, h: 0.8 }, rule: { surface: 'WALL', footprint: [0.8, 0.06], rotationStep: 90, allowOverlap: false, snapSize: SNAP } },
  { kind: 'furniture', id: 'curtain', name: 'Rèm cửa', category: 'decor', price: 10, colors: PASTEL, height: 1.7, mount: { y: 1.1, h: 1.7 }, rule: { surface: 'WALL', footprint: [1.25, 0.08], rotationStep: 90, allowOverlap: false, snapSize: SNAP } },
  floor('plant', 'Chậu cây', 'plant', 0, [0.5, 0.5], 0.9, {}, GREEN),
  floor('plant-big', 'Cây lớn', 'plant', 10, [0.8, 0.8], 1.5, {}, GREEN),
  floor('teddy', 'Gấu bông', 'plush', 0, [0.5, 0.5], 0.5, {}, PLUSH),
  floor('bunny-plush', 'Thỏ bông', 'plush', 8, [0.5, 0.5], 0.85, {}, PASTEL),
];

export const mascotCatalog: MascotItem[] = [
  { kind: 'mascot', id: 'bunny', name: 'Bạn Thỏ', price: 50 },
  { kind: 'mascot', id: 'cat', name: 'Bạn Mèo', price: 50 },
  { kind: 'mascot', id: 'squishy', name: 'Bạn Bánh Bao', price: 50 },
];

export const catalog: CatalogItem[] = [...furnitureCatalog, ...mascotCatalog];
export const findItem = (id: string): CatalogItem | undefined => catalog.find((c) => c.id === id);
export const findFurniture = (id: string): FurnitureItem | undefined => furnitureCatalog.find((c) => c.id === id);
