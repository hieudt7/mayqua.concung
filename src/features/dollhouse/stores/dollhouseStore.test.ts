import { useDollhouseStore, HISTORY_LIMIT } from './dollhouseStore';
import type { HouseRepository, HouseSave } from '../services/housePersistence';

const memoryRepo = (): HouseRepository & { saved: Record<string, HouseSave> } => {
  const saved: Record<string, HouseSave> = {};
  return {
    saved,
    load: (id) => saved[id] ?? null,
    save: (id, input) => (saved[id] = { schema: 1, layoutVersion: Math.max(saved[id]?.layoutVersion ?? 0, input.baseVersion) + 1, updatedAt: 'now', placements: input.placements, roomStyles: input.roomStyles }),
  };
};
const s = () => useDollhouseStore.getState();

beforeEach(() => {
  s().load('child-1', [], memoryRepo());
  s().enterRoom('room-bedroom');
});

describe('dollhouseStore', () => {
  it('starts in HOUSE view, opens a room straight from it, and goes back', () => {
    s().load('child-1', [], memoryRepo());
    expect(s().camera.mode).toBe('HOUSE');
    s().enterRoom('room-bedroom');
    expect(s().camera).toMatchObject({ mode: 'ROOM', selectedRoomId: 'room-bedroom', selectedFloorId: 'floor-1' });
    s().goBack();
    expect(s().camera).toMatchObject({ mode: 'HOUSE', selectedRoomId: undefined });
  });

  it('places owned furniture into the current room and selects it; refuses unowned', () => {
    expect(s().placeFromInventory('bed', false)).toBe(false);
    expect(s().placements).toHaveLength(0);
    expect(s().placeFromInventory('bed', true)).toBe(true);
    expect(s().placements).toHaveLength(1);
    expect(s().placements[0].roomId).toBe('room-bedroom');
    expect(s().selectedInstanceId).toBe(s().placements[0].instanceId);
  });

  it('rotate / recolor / move / stow all go through undo and redo', () => {
    s().placeFromInventory('bed', true);
    const id = s().selectedInstanceId!;
    expect(s().rotateSelected()).toBe(true);
    s().recolorSelected('c2');
    expect(s().commitMove(id, 0.5, 0.5)).toBe(true);
    s().stowSelected();
    expect(s().placements).toHaveLength(0);

    s().undo(); // un-stow
    expect(s().placements).toHaveLength(1);
    s().undo(); // un-move
    expect(s().placements[0].position[0]).not.toBe(0.5);
    s().undo(); // un-recolor
    expect(s().placements[0].colorVariantId).toBe('c0');
    s().undo(); // un-rotate
    expect(s().placements[0].rotationY).toBe(0);
    s().undo(); // un-place
    expect(s().placements).toHaveLength(0);
    s().undo(); // nothing left: no-op
    expect(s().placements).toHaveLength(0);

    s().redo();
    expect(s().placements).toHaveLength(1);
    s().redo();
    s().redo();
    s().redo();
    s().redo();
    expect(s().placements).toHaveLength(0);
  });

  it('a new action after undo clears the redo stack', () => {
    s().placeFromInventory('chair', true);
    s().undo();
    expect(s().future).toHaveLength(1);
    s().placeFromInventory('desk', true);
    expect(s().future).toHaveLength(0);
  });

  it('an invalid move reverts: placements unchanged, history untouched, a notice is raised', () => {
    s().placeFromInventory('bed', true);
    const id = s().selectedInstanceId!;
    const before = s().placements;
    const pastLen = s().past.length;
    expect(s().commitMove(id, 9, 9)).toBe(false);
    expect(s().placements).toBe(before);
    expect(s().past).toHaveLength(pastLen);
    expect(s().notice?.text).toMatch(/tường/);
  });

  it('keeps camera-rotation separate from world transforms', () => {
    s().placeFromInventory('bed', true);
    const before = JSON.stringify(s().placements);
    s().rotateCamera(1);
    s().rotateCamera(1);
    s().rotateCamera(-1);
    expect(s().camera.rotation).toBe(90);
    expect(JSON.stringify(s().placements)).toBe(before);
  });

  it('clamps zoom', () => {
    s().zoomBy(100);
    expect(s().camera.zoom).toBeLessThanOrEqual(2.4);
    s().zoomBy(0.0001);
    expect(s().camera.zoom).toBeGreaterThanOrEqual(0.6);
  });

  it('caps history length', () => {
    s().placeFromInventory('chair', true);
    for (let i = 0; i < HISTORY_LIMIT + 20; i++) s().rotateSelected();
    expect(s().past.length).toBeLessThanOrEqual(HISTORY_LIMIT);
  });

  it('persists only when dirty, bumps layoutVersion, and reloads the same layout', () => {
    const repo = memoryRepo();
    s().load('child-1', [], repo);
    s().enterRoom('room-bedroom');
    s().persist(repo);
    expect(repo.saved['child-1']).toBeUndefined(); // nothing to save yet (no owned items → no template seeding)
    s().placeFromInventory('bed', true);
    s().persist(repo);
    expect(repo.saved['child-1'].placements).toHaveLength(1);
    const v = s().layoutVersion;
    expect(v).toBe(1);
    s().persist(repo);
    expect(s().layoutVersion).toBe(v); // clean: no extra save
    s().load('child-1', [], repo);
    expect(s().placements).toHaveLength(1);
    expect(s().layoutVersion).toBe(1);
  });

  it('undo marks the layout dirty so it gets saved', () => {
    const repo = memoryRepo();
    s().load('child-1', [], repo);
    s().enterRoom('room-bedroom');
    s().placeFromInventory('bed', true);
    s().persist(repo);
    s().undo();
    expect(s().dirty).toBe(true);
    s().persist(repo);
    expect(repo.saved['child-1'].placements).toHaveLength(0);
  });
});

describe('first visit, templates and room tools', () => {
  const OWNED = ['bed', 'desk', 'chair', 'rug-flower', 'plant', 'teddy', 'lamp', 'frame'];
  it('furnishes every room from its template with the owned items on the first visit, and saves it', () => {
    const repo = memoryRepo();
    s().load('kid', OWNED, repo);
    const rooms = new Set(s().placements.map((p) => p.roomId));
    expect(rooms).toEqual(new Set(['room-bedroom']));
    for (const p of s().placements) expect(OWNED).toContain(p.furnitureId);
    expect(s().dirty).toBe(true);
    s().persist(repo);
    expect(repo.saved['kid'].placements.length).toBe(s().placements.length);
    // second visit loads the saved layout and does not re-seed
    const before = s().placements.length;
    s().clearRoom('room-bedroom');
    s().persist(repo);
    s().load('kid', OWNED, repo);
    expect(s().placements.length).toBeLessThan(before);
  });
  it('drops saved placements that belong to rooms that no longer exist', () => {
    const repo = memoryRepo();
    repo.saved['old'] = { schema: 1, layoutVersion: 3, updatedAt: 'x', roomStyles: { 'room-kitchen': { wallColorId: 'w-mint', floorMaterialId: 'f-wood' } }, placements: [{ instanceId: 'a', furnitureId: 'bed', roomId: 'room-kitchen', position: [0, 0, 0], rotationY: 0, colorVariantId: 'c0' }, { instanceId: 'b', furnitureId: 'bed', roomId: 'room-bedroom', position: [0, 0, 0], rotationY: 0, colorVariantId: 'c0' }] };
    s().load('old', OWNED, repo);
    expect(s().placements.map((p) => p.instanceId)).toEqual(['b']);
    expect(Object.keys(s().roomStyles)).toEqual([]);
    expect(s().layoutVersion).toBe(3);
  });
  it('duplicates the selected item (only if owned) and the copy is selected', () => {
    s().load('kid', [], memoryRepo());
    s().enterRoom('room-bedroom');
    s().placeFromInventory('chair', true);
    const first = s().selectedInstanceId;
    expect(s().duplicateSelected([])).toBe(false);
    expect(s().duplicateSelected(['chair'])).toBe(true);
    expect(s().placements).toHaveLength(2);
    expect(s().selectedInstanceId).not.toBe(first);
    expect(s().placements[1].colorVariantId).toBe(s().placements[0].colorVariantId);
  });
  it('applyTemplate replaces only that room, clearRoom empties it, both are undoable', () => {
    s().load('kid', [], memoryRepo());
    s().enterRoom('room-bedroom');
    s().placeFromInventory('bed', true);
    s().applyTemplate('room-bedroom', OWNED);
    expect(s().placements.filter((p) => p.roomId === 'room-bedroom').length).toBeGreaterThan(1);
    s().clearRoom('room-bedroom');
    expect(s().placements.filter((p) => p.roomId === 'room-bedroom')).toHaveLength(0);
    s().undo();
    expect(s().placements.filter((p) => p.roomId === 'room-bedroom').length).toBeGreaterThan(1);
    s().undo();
    expect(s().placements.filter((p) => p.roomId === 'room-bedroom')).toHaveLength(1);
  });
  it('room style patches merge (colour, wallpaper, floor) and undo', () => {
    s().load('kid', [], memoryRepo());
    s().setRoomStyle('room-bedroom', { wallpaperId: 'wp-stars' });
    s().setRoomStyle('room-bedroom', { floorMaterialId: 'f-tile' });
    expect(s().roomStyles['room-bedroom']).toEqual({ wallColorId: 'w-pink', wallpaperId: 'wp-stars', floorMaterialId: 'f-tile' });
    s().undo();
    expect(s().roomStyles['room-bedroom'].floorMaterialId).toBe('f-wood');
  });
});
