import type { CameraMode, CameraRotation, House, RoomDefinition } from '../types';

export const ELEVATION = Math.atan(1 / Math.SQRT2); // true isometric, ≈ 35.26°
export const BASE_AZIMUTH = Math.PI / 4;
export const CAMERA_DISTANCE = 40;
export const MIN_ZOOM = 0.6;
export const MAX_ZOOM = 2.4;

export const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));
export const rotationFromSteps = (steps: number): CameraRotation => ((((steps % 4) + 4) % 4) * 90) as CameraRotation;
export const azimuthFromSteps = (steps: number) => BASE_AZIMUTH + steps * (Math.PI / 2);

/** Horizontal unit vector from the look-at target towards the camera, in (x, z). */
export const horizontalToCamera = (azimuth: number): [number, number] => [Math.sin(azimuth), Math.cos(azimuth)];

export function cameraPosition(target: [number, number, number], azimuth: number, distance = CAMERA_DISTANCE): [number, number, number] {
  return [target[0] + distance * Math.cos(ELEVATION) * Math.sin(azimuth), target[1] + distance * Math.sin(ELEVATION), target[2] + distance * Math.cos(ELEVATION) * Math.cos(azimuth)];
}

/** World units the view should span (diagonally) per mode; drives the ortho zoom for a given viewport. */
export const VIEW_SPAN: Record<CameraMode, number> = { HOUSE: 15, FLOOR: 9, ROOM: 13.2 };

export function zoomForViewport(mode: CameraMode, userZoom: number, viewport: { width: number; height: number }): number {
  const px = Math.min(viewport.width, viewport.height * 1.15);
  // an upright phone has lots of spare height: let a room fill the width instead of floating small in the middle
  const portrait = mode === 'ROOM' && viewport.width < viewport.height * 0.7 ? 1.35 : 1;
  return ((px / VIEW_SPAN[mode]) * portrait) * clampZoom(userZoom);
}

export { FLOOR_HEIGHT } from '../house';
import { FLOOR_HEIGHT } from '../house';

export function cameraTarget(mode: CameraMode, house: House, floorId: string | undefined, roomId: string | undefined): [number, number, number] {
  if (mode === 'ROOM' && roomId) {
    const floor = house.floors.find((f) => f.rooms.some((r) => r.id === roomId));
    const room = floor?.rooms.find((r) => r.id === roomId);
    if (floor && room) return [room.position[0], (floor.level - 1) * FLOOR_HEIGHT + 0.8, room.position[2]];
  }
  // HOUSE (and the unused FLOOR mode): centre of the whole tower
  const top = Math.max(1, ...house.floors.filter((f) => f.unlocked).map((f) => f.level));
  void floorId;
  return [0, ((top - 1) * FLOOR_HEIGHT) / 2 + 0.9, 0];
}

export function findRoom(house: House, roomId: string): RoomDefinition | undefined {
  for (const f of house.floors) {
    const r = f.rooms.find((x) => x.id === roomId);
    if (r) return r;
  }
  return undefined;
}

export type WallSide = 'N' | 'S' | 'E' | 'W';
/** Outward normal (x, z) of each wall. */
export const WALL_NORMALS: Record<WallSide, [number, number]> = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };

/**
 * A wall hides (drops to a knee-high ledge) when its outward face points towards the camera, so it can never block the
 * child's view of the room. Threshold keeps walls that are edge-on visible.
 */
export function wallHidden(side: WallSide, azimuth: number): boolean {
  const c = horizontalToCamera(azimuth);
  const n = WALL_NORMALS[side];
  return n[0] * c[0] + n[1] * c[1] > 0.3;
}
