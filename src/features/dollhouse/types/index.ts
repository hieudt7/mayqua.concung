export type CameraMode = 'HOUSE' | 'FLOOR' | 'ROOM';
export type CameraRotation = 0 | 90 | 180 | 270;

export interface CameraState {
  mode: CameraMode;
  rotation: CameraRotation;
  zoom: number;
  selectedFloorId?: string;
  selectedRoomId?: string;
}

export type RoomType = 'bedroom' | 'study' | 'playroom' | 'living' | 'kitchen' | 'bathroom';

export interface RoomDefinition {
  id: string;
  type: RoomType;
  /** World position of the room's centre on the floor plane. */
  position: [number, number, number];
  /** Width (x) and depth (z) in world units. */
  size: [number, number];
  wallColorId: string;
  floorMaterialId: string;
}

export interface FloorDefinition {
  id: string;
  level: number;
  unlocked: boolean;
  rooms: RoomDefinition[];
}

export interface House {
  id: string;
  floors: FloorDefinition[];
}

export interface FurnitureInstance {
  instanceId: string;
  furnitureId: string;
  roomId: string;
  /** Room-local (relative to the room centre), never camera/pixel space. y = height of the support surface. */
  position: [number, number, number];
  /** Radians; always a multiple of PI/2 in this MVP. */
  rotationY: number;
  colorVariantId: string;
  /** Set for TABLE items: the instance they stand on. */
  supportId?: string;
}

export interface WallColor { id: string; name: string; hex: string }
/** Wall/floor choice for a room: a flat colour, optionally covered by a wallpaper pattern. */
export interface RoomStyle { wallColorId: string; wallpaperId: string | null; floorMaterialId: string }
export interface FloorMaterial { id: string; name: string; hex: string }
