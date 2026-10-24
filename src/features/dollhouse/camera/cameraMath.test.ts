import { azimuthFromSteps, cameraPosition, cameraTarget, clampZoom, MAX_ZOOM, MIN_ZOOM, rotationFromSteps, wallHidden, zoomForViewport, type WallSide } from './cameraMath';
import { createDefaultHouse } from '../house';

describe('camera math', () => {
  it('maps cumulative steps to 0/90/180/270 including negatives', () => {
    expect([0, 1, 2, 3, 4, 5].map(rotationFromSteps)).toEqual([0, 90, 180, 270, 0, 90]);
    expect(rotationFromSteps(-1)).toBe(270);
  });
  it('hides exactly the two camera-facing walls at every 90° step', () => {
    for (let step = 0; step < 4; step++) {
      const hidden = (['N', 'S', 'E', 'W'] as WallSide[]).filter((s) => wallHidden(s, azimuthFromSteps(step)));
      expect(hidden, `step ${step}`).toHaveLength(2);
      // opposite walls are never hidden together
      expect(!(hidden.includes('N') && hidden.includes('S'))).toBe(true);
      expect(!(hidden.includes('E') && hidden.includes('W'))).toBe(true);
    }
    // Default view from +x,+z: S and E walls face the camera.
    expect((['N', 'S', 'E', 'W'] as WallSide[]).filter((s) => wallHidden(s, azimuthFromSteps(0))).sort()).toEqual(['E', 'S']);
  });
  it('puts the camera above and on the azimuth side of the target', () => {
    const [x, y, z] = cameraPosition([0, 0, 0], azimuthFromSteps(0));
    expect(y).toBeGreaterThan(0);
    expect(x).toBeGreaterThan(0);
    expect(z).toBeGreaterThan(0);
  });
  it('clamps zoom and zooms closer for ROOM than HOUSE', () => {
    expect(clampZoom(0)).toBe(MIN_ZOOM);
    expect(clampZoom(99)).toBe(MAX_ZOOM);
    const vp = { width: 1024, height: 768 };
    expect(zoomForViewport('ROOM', 1, vp)).toBeGreaterThan(zoomForViewport('HOUSE', 1, vp));
    // an upright phone enlarges the room to use its spare height
    const phoneZoom = zoomForViewport('ROOM', 1, { width: 390, height: 844 });
    expect(phoneZoom).toBeCloseTo((390 / 13.2) * 1.35, 5);
    expect(zoomForViewport('HOUSE', 1, { width: 390, height: 844 })).toBeCloseTo(390 / 15, 5);
  });
  it('targets the room centre only in ROOM mode', () => {
    const house = createDefaultHouse();
    const floor = house.floors[0];
    const room = floor.rooms[0];
    const t = cameraTarget('ROOM', house, floor.id, room.id);
    expect(t[0]).toBe(room.position[0]);
    // a higher floor is looked at higher up
    const tall = { ...house, floors: [...house.floors, { id: 'f2', level: 2, unlocked: true, rooms: [{ ...room, id: 'r2' }] }] };
    expect(cameraTarget('ROOM', tall, 'f2', 'r2')[1]).toBeGreaterThan(t[1]);
    expect(cameraTarget('HOUSE', house, undefined, undefined)[0]).toBe(0);
  });
});
