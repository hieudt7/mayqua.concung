import { create } from 'zustand';
import { findFurniture } from '@/features/shop/catalog';
import { createDefaultHouse } from '../house';
import { clampZoom, findRoom, rotationFromSteps } from '../camera/cameraMath';
import { moveInstance, placeNew, recolorInstance, removeInstance, rotateInstance, type OpResult } from '../placement/layoutOps';
import { localHouseRepository, type HouseRepository } from '../services/housePersistence';
import { buildTemplate } from '../templates';
import type { CameraMode, CameraState, FurnitureInstance, House, RoomStyle } from '../types';

export const HISTORY_LIMIT = 50;
export type Notice = { id: number; text: string } | null;

interface DragState {
  instanceId: string;
  x: number;
  z: number;
  /** Wall items re-orient as they slide between walls. */
  rotationY?: number;
  valid: boolean;
}

interface DollhouseState {
  childId: string | null;
  house: House;
  placements: FurnitureInstance[];
  roomStyles: Record<string, RoomStyle>;
  past: { placements: FurnitureInstance[]; roomStyles: Record<string, RoomStyle> }[];
  future: { placements: FurnitureInstance[]; roomStyles: Record<string, RoomStyle> }[];
  layoutVersion: number;
  dirty: boolean;
  selectedInstanceId: string | null;
  drag: DragState | null;
  camera: CameraState;
  /** Cumulative quarter-turns so the tween never unwinds the long way round. */
  rotationSteps: number;
  notice: Notice;
  /** Pixels at the bottom of the screen covered by UI; the ROOM camera shifts the picture up by half of it. */
  bottomInset: number;

  /** `owned` = ids the child owns; used to furnish rooms from templates the first time. */
  load: (childId: string, owned?: string[], repo?: HouseRepository) => void;
  persist: (repo?: HouseRepository) => void;
  select: (id: string | null) => void;
  setDrag: (d: DragState | null) => void;
  commitMove: (instanceId: string, x: number, z: number) => boolean;
  placeFromInventory: (furnitureId: string, owned: boolean) => boolean;
  rotateSelected: () => boolean;
  recolorSelected: (variantId: string) => void;
  stowSelected: () => void;
  setRoomStyle: (roomId: string, patch: Partial<RoomStyle>) => void;
  duplicateSelected: (owned: string[]) => boolean;
  applyTemplate: (roomId: string, owned: string[]) => void;
  clearRoom: (roomId: string) => void;
  enterRoom: (roomId: string) => void;
  undo: () => void;
  redo: () => void;
  setMode: (mode: CameraMode, ids?: { floorId?: string; roomId?: string }) => void;
  goBack: () => void;
  rotateCamera: (dir: 1 | -1) => void;
  zoomBy: (factor: number) => void;
  notify: (text: string) => void;
  setBottomInset: (px: number) => void;
}

const REASON_TEXT: Record<string, string> = {
  out_of_bounds: 'Chỗ này chật quá, đồ chạm vào tường rồi!',
  collision: 'Chỗ này có đồ khác rồi, thử chỗ khác nhé!',
  needs_surface: 'Đèn cần đặt lên trên bàn nhé!',
  no_space: 'Phòng đầy rồi, hãy cất bớt đồ nhé!',
  not_found: 'Không tìm thấy món đồ này.',
  unknown_item: 'Món đồ này chưa đặt được.',
};
/** A drag ends with a synthetic click on whatever is under the pointer; callers use this to ignore it. */
let lastDragEnd = 0;
export const markDragEnd = () => {
  lastDragEnd = performance.now();
};
export const justDragged = () => performance.now() - lastDragEnd < 300;
let noticeSeq = 0;
let idSeq = 0;
const newId = () => globalThis.crypto?.randomUUID?.() ?? `inst-${Date.now()}-${idSeq++}`;

const initialCamera: CameraState = { mode: 'HOUSE', rotation: 0, zoom: 1, selectedFloorId: undefined, selectedRoomId: undefined };

export const useDollhouseStore = create<DollhouseState>()((set, get) => {
  const commit = (r: OpResult, extra: Partial<DollhouseState> = {}): boolean => {
    if (!r.ok) {
      set({ notice: { id: ++noticeSeq, text: REASON_TEXT[r.reason] ?? 'Chưa đặt được.' } });
      return false;
    }
    const s = get();
    set({
      past: [...s.past, { placements: s.placements, roomStyles: s.roomStyles }].slice(-HISTORY_LIMIT),
      future: [],
      placements: r.placements,
      dirty: true,
      ...extra,
    });
    return true;
  };
  const selectedRoom = () => {
    const s = get();
    const inst = s.placements.find((p) => p.instanceId === s.selectedInstanceId);
    return inst ? findRoom(s.house, inst.roomId) : undefined;
  };

  return {
    childId: null,
    house: createDefaultHouse(),
    placements: [],
    roomStyles: {},
    past: [],
    future: [],
    layoutVersion: 0,
    dirty: false,
    selectedInstanceId: null,
    drag: null,
    camera: initialCamera,
    rotationSteps: 0,
    notice: null,
    bottomInset: 0,
    setBottomInset: (px) => set((s) => (Math.abs(s.bottomInset - px) < 2 ? s : { bottomInset: px })),

    load: (childId, owned = [], repo = localHouseRepository) => {
      const saved = repo.load(childId);
      const house = createDefaultHouse();
      const roomIds = new Set(house.floors.flatMap((f) => f.rooms.map((r) => r.id)));
      // layouts saved by older versions may reference rooms that no longer exist: keep only the valid ones
      let placements = (saved?.placements ?? []).filter((p) => roomIds.has(p.roomId));
      const roomStyles: Record<string, RoomStyle> = {};
      for (const [id, st] of Object.entries(saved?.roomStyles ?? {})) if (roomIds.has(id)) roomStyles[id] = { wallColorId: st.wallColorId, wallpaperId: st.wallpaperId ?? null, floorMaterialId: st.floorMaterialId };
      let seeded = false;
      if (!saved) {
        // first visit: furnish each room from its template with what the child already owns
        placements = house.floors.flatMap((f) => f.rooms.flatMap((r) => buildTemplate(r, owned, newId)));
        seeded = placements.length > 0;
      }
      set({
        childId,
        house,
        placements,
        roomStyles,
        layoutVersion: saved?.layoutVersion ?? 0,
        past: [],
        future: [],
        dirty: seeded,
        selectedInstanceId: null,
        drag: null,
        camera: initialCamera,
        rotationSteps: 0,
      });
    },
    persist: (repo = localHouseRepository) => {
      const s = get();
      if (!s.childId || !s.dirty) return;
      const saved = repo.save(s.childId, { placements: s.placements, roomStyles: s.roomStyles, baseVersion: s.layoutVersion });
      set({ layoutVersion: saved.layoutVersion, dirty: false });
    },
    select: (id) => set({ selectedInstanceId: id }),
    setDrag: (drag) => set({ drag }),

    commitMove: (instanceId, x, z) => {
      const s = get();
      const inst = s.placements.find((p) => p.instanceId === instanceId);
      const room = inst && findRoom(s.house, inst.roomId);
      if (!inst || !room) return false;
      return commit(moveInstance(s.placements, instanceId, x, z, room));
    },
    placeFromInventory: (furnitureId, owned) => {
      const s = get();
      const item = findFurniture(furnitureId);
      const roomId = s.camera.selectedRoomId;
      const room = roomId ? findRoom(s.house, roomId) : undefined;
      if (!owned || !item || !room) return false;
      const instanceId = newId();
      const ok = commit(placeNew({ placements: s.placements, room, item, instanceId }), { selectedInstanceId: instanceId });
      return ok;
    },
    rotateSelected: () => {
      const s = get();
      const room = selectedRoom();
      if (!s.selectedInstanceId || !room) return false;
      return commit(rotateInstance(s.placements, s.selectedInstanceId, room));
    },
    recolorSelected: (variantId) => {
      const s = get();
      if (s.selectedInstanceId) commit(recolorInstance(s.placements, s.selectedInstanceId, variantId));
    },
    stowSelected: () => {
      const s = get();
      if (s.selectedInstanceId) commit(removeInstance(s.placements, s.selectedInstanceId), { selectedInstanceId: null });
    },
    setRoomStyle: (roomId, patch) => {
      const s = get();
      const room = findRoom(s.house, roomId);
      if (!room) return;
      const cur: RoomStyle = s.roomStyles[roomId] ?? { wallColorId: room.wallColorId, wallpaperId: null, floorMaterialId: room.floorMaterialId };
      set({
        past: [...s.past, { placements: s.placements, roomStyles: s.roomStyles }].slice(-HISTORY_LIMIT),
        future: [],
        roomStyles: { ...s.roomStyles, [roomId]: { ...cur, ...patch } },
        dirty: true,
      });
    },
    duplicateSelected: (owned) => {
      const s = get();
      const inst = s.placements.find((p) => p.instanceId === s.selectedInstanceId);
      const item = inst && findFurniture(inst.furnitureId);
      const room = inst && findRoom(s.house, inst.roomId);
      if (!inst || !item || !room || !owned.includes(item.id)) return false;
      const instanceId = newId();
      return commit(placeNew({ placements: s.placements, room, item, instanceId, colorVariantId: inst.colorVariantId }), { selectedInstanceId: instanceId });
    },
    applyTemplate: (roomId, owned) => {
      const s = get();
      const room = findRoom(s.house, roomId);
      if (!room) return;
      const kept = s.placements.filter((p) => p.roomId !== roomId);
      const fresh = buildTemplate(room, owned, newId);
      set({ past: [...s.past, { placements: s.placements, roomStyles: s.roomStyles }].slice(-HISTORY_LIMIT), future: [], placements: [...kept, ...fresh], dirty: true, selectedInstanceId: null });
    },
    clearRoom: (roomId) => {
      const s = get();
      if (!s.placements.some((p) => p.roomId === roomId)) return;
      set({ past: [...s.past, { placements: s.placements, roomStyles: s.roomStyles }].slice(-HISTORY_LIMIT), future: [], placements: s.placements.filter((p) => p.roomId !== roomId), dirty: true, selectedInstanceId: null });
    },
    enterRoom: (roomId) => get().setMode('ROOM', { roomId }),

    undo: () => {
      const s = get();
      const prev = s.past[s.past.length - 1];
      if (!prev) return;
      const stillThere = prev.placements.some((p) => p.instanceId === s.selectedInstanceId);
      set({
        past: s.past.slice(0, -1),
        future: [{ placements: s.placements, roomStyles: s.roomStyles }, ...s.future].slice(0, HISTORY_LIMIT),
        placements: prev.placements,
        roomStyles: prev.roomStyles,
        selectedInstanceId: stillThere ? s.selectedInstanceId : null,
        dirty: true,
      });
    },
    redo: () => {
      const s = get();
      const nxt = s.future[0];
      if (!nxt) return;
      const stillThere = nxt.placements.some((p) => p.instanceId === s.selectedInstanceId);
      set({
        future: s.future.slice(1),
        past: [...s.past, { placements: s.placements, roomStyles: s.roomStyles }].slice(-HISTORY_LIMIT),
        placements: nxt.placements,
        roomStyles: nxt.roomStyles,
        selectedInstanceId: stillThere ? s.selectedInstanceId : null,
        dirty: true,
      });
    },

    setMode: (mode, ids = {}) => {
      const s = get();
      const floorFromRoom = ids.roomId ? s.house.floors.find((f) => f.rooms.some((r) => r.id === ids.roomId))?.id : undefined;
      const floorId = ids.floorId ?? floorFromRoom ?? s.camera.selectedFloorId ?? s.house.floors.find((f) => f.unlocked)?.id;
      set({ camera: { ...s.camera, mode, selectedFloorId: mode === 'HOUSE' ? undefined : floorId, selectedRoomId: mode === 'ROOM' ? ids.roomId : undefined }, selectedInstanceId: null, drag: null });
    },
    goBack: () => {
      const s = get();
      // one room per floor: the house view leads straight into a room and back
      if (s.camera.mode !== 'HOUSE') get().setMode('HOUSE');
    },
    rotateCamera: (dir) => {
      const s = get();
      const steps = s.rotationSteps + dir;
      set({ rotationSteps: steps, camera: { ...s.camera, rotation: rotationFromSteps(steps) } });
    },
    zoomBy: (factor) => set((s) => ({ camera: { ...s.camera, zoom: clampZoom(s.camera.zoom * factor) } })),
    notify: (text) => set({ notice: { id: ++noticeSeq, text } }),
  };
});
