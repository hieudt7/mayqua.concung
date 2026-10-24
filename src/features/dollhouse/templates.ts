import { findFurniture } from '@/features/shop/catalog';
import type { FurnitureInstance, RoomDefinition, RoomType } from './types';
import { validatePlacement } from './placement/PlacementRules';
import { snap } from './placement/GridSnap';

/** Templates were laid out for a 5×4 room; positions are spread to fill the larger room. */
const ROOM_SCALE: [number, number] = [1.4, 1.5];

export interface TemplateEntry {
  furnitureId: string;
  x: number;
  z: number;
  /** Quarter turns (0–3) about Y; wall items ignore it (they face into the room). */
  rot?: number;
  color?: string;
}
export interface RoomTemplate {
  type: RoomType;
  name: string;
  entries: TemplateEntry[];
}

/** Starter layouts per room type (the mock's "Mẫu phòng"). Entries for items the child does not own are skipped. */
const spread = (entries: TemplateEntry[]): TemplateEntry[] => entries.map((e) => ({ ...e, x: snap(e.x * ROOM_SCALE[0]), z: snap(e.z * ROOM_SCALE[1]) }));

export const ROOM_TEMPLATES: RoomTemplate[] = ([
  {
    type: 'bedroom', name: 'Phòng ngủ',
    entries: [
      { furnitureId: 'rug-flower', x: -0.25, z: 0.25 },
      { furnitureId: 'bed', x: 0.75, z: -1.25 },
      { furnitureId: 'nightstand', x: -0.5, z: -1.5 },
      { furnitureId: 'lamp', x: -0.5, z: -1.5 },
      { furnitureId: 'wardrobe', x: -2.0, z: 0.5, rot: 1 },
      { furnitureId: 'desk', x: 1.75, z: 0.5, rot: 3 },
      { furnitureId: 'chair', x: 1.0, z: 0.5, rot: 1 },
      { furnitureId: 'lamp', x: 1.75, z: 0.5 },
      { furnitureId: 'plant', x: -2.0, z: -1.5 },
      { furnitureId: 'teddy', x: 0.5, z: 1.5 },
      { furnitureId: 'frame', x: 0.75, z: -2 },
    ],
  },
  {
    type: 'study', name: 'Phòng học',
    entries: [
      { furnitureId: 'rug-rect', x: 0.6, z: 0.4 },
      { furnitureId: 'desk', x: -0.75, z: -1.45 },
      { furnitureId: 'chair', x: -0.75, z: -0.6, rot: 2 },
      { furnitureId: 'lamp', x: -0.5, z: -1.45 },
      { furnitureId: 'bookshelf', x: -2.15, z: 0.5, rot: 1 },
      { furnitureId: 'plant', x: 2.0, z: -1.5 },
      { furnitureId: 'teddy', x: 1.0, z: 1.4 },
      { furnitureId: 'frame', x: 1.25, z: -2 },
    ],
  },
  {
    type: 'playroom', name: 'Phòng chơi',
    entries: [
      { furnitureId: 'rug-round', x: 0, z: 0.25 },
      { furnitureId: 'rug-flower', x: 0, z: 0.25 },
      { furnitureId: 'teddy', x: -0.5, z: 0.25 },
      { furnitureId: 'bunny-plush', x: 0.5, z: 0.25 },
      { furnitureId: 'plant', x: 2.0, z: -1.5 },
      { furnitureId: 'plant-big', x: -1.75, z: -1.4 },
      { furnitureId: 'bookshelf', x: 1.0, z: -1.6 },
      { furnitureId: 'bed', x: -1.25, z: 1.35 },
      { furnitureId: 'frame', x: -0.5, z: -2 },
    ],
  },
] as RoomTemplate[]).map((t) => ({ ...t, entries: spread(t.entries) }));

export const templateFor = (type: RoomType): RoomTemplate | undefined => ROOM_TEMPLATES.find((t) => t.type === type);

/**
 * Builds placements for a room from its template, skipping anything the child does not own or that does not fit
 * (every candidate goes through the same validator as hand placement).
 */
export function buildTemplate(room: RoomDefinition, owned: string[], newId: () => string, existing: FurnitureInstance[] = []): FurnitureInstance[] {
  const t = templateFor(room.type);
  const out: FurnitureInstance[] = [];
  if (!t) return out;
  for (const e of t.entries) {
    const item = findFurniture(e.furnitureId);
    if (!item || !owned.includes(item.id)) continue;
    const rotationY = ((e.rot ?? 0) * Math.PI) / 2;
    const v = validatePlacement({ room, item, x: e.x, z: e.z, rotationY, placements: [...existing, ...out] });
    if (!v.valid) continue;
    out.push({
      instanceId: newId(),
      furnitureId: item.id,
      roomId: room.id,
      position: [v.pose?.x ?? e.x, v.y, v.pose?.z ?? e.z],
      rotationY: v.pose?.rotationY ?? rotationY,
      colorVariantId: e.color ?? item.colors[0].id,
      supportId: v.supportId,
    });
  }
  return out;
}
