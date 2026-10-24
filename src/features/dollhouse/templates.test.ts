import { ROOM_TEMPLATES, buildTemplate, templateFor } from './templates';
import { createDefaultHouse } from './house';
import { furnitureCatalog } from '@/features/shop/catalog';
import { STARTER_ITEMS } from '@/features/economy/ledger';

const house = createDefaultHouse();
const rooms = house.floors.flatMap((f) => f.rooms);
const all = furnitureCatalog.map((f) => f.id);
let n = 0;
const id = () => `t${n++}`;

describe('room templates', () => {
  it('exist for every room of the default house', () => {
    for (const r of rooms) expect(templateFor(r.type), r.type).toBeDefined();
    expect(ROOM_TEMPLATES.map((t) => t.type).sort()).toEqual(['bedroom', 'playroom', 'study']);
  });
  it('place every entry when the child owns everything (the layouts are all valid)', () => {
    for (const r of rooms) {
      const t = templateFor(r.type)!;
      const placed = buildTemplate(r, all, id);
      expect(placed.length, `${r.type}: ${t.entries.map((e) => e.furnitureId).join(',')}`).toBe(t.entries.length);
    }
  });
  it('only place owned items, and still furnish the room from the free starter set', () => {
    for (const r of rooms) {
      const placed = buildTemplate(r, STARTER_ITEMS, id);
      expect(placed.length, r.type).toBeGreaterThanOrEqual(3);
      for (const p of placed) expect(STARTER_ITEMS).toContain(p.furnitureId);
    }
  });
  it('keeps table lamps on their desk or nightstand', () => {
    const bedroom = rooms.find((r) => r.type === 'bedroom')!;
    const placed = buildTemplate(bedroom, all, id);
    for (const p of placed.filter((x) => x.furnitureId === 'lamp')) {
      expect(p.supportId).toBeDefined();
      expect(placed.some((q) => q.instanceId === p.supportId)).toBe(true);
    }
  });
});
