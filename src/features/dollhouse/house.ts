import type { House } from './types';

export const WALL_HEIGHT = 2.4;
export const WALL_THICKNESS = 0.12;
/** Vertical distance between storeys. */
export const FLOOR_HEIGHT = 2.9;
export const ROOM_SIZE: [number, number] = [7, 6];

export { wallColors, floorMaterials } from './materials';

/**
 * The house starts with a single floor holding one large room. More floors can be added later by giving the
 * House more entries (each floor still holds exactly one room).
 */
export function createDefaultHouse(): House {
  return {
    id: 'house-1',
    floors: [
      { id: 'floor-1', level: 1, unlocked: true, rooms: [{ id: 'room-bedroom', type: 'bedroom', position: [0, 0, 0], size: [...ROOM_SIZE], wallColorId: 'w-pink', floorMaterialId: 'f-wood' }] },
    ],
  };
}

export const ROOM_NAMES: Record<string, string> = { bedroom: 'Phòng ngủ', study: 'Phòng học', playroom: 'Phòng chơi', living: 'Phòng khách', kitchen: 'Nhà bếp', bathroom: 'Phòng tắm' };
