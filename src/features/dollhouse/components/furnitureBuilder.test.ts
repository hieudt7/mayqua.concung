import * as THREE from 'three';
import { buildFurniture, furnitureColor, hasBuilder } from './furnitureBuilder';
import { furnitureCatalog } from '@/features/shop/catalog';

describe('furnitureBuilder', () => {
  it('has a model for every furniture item in the catalog', () => {
    for (const f of furnitureCatalog) expect(hasBuilder(f.id), f.id).toBe(true);
  });

  it('each floor model fits its declared footprint and height (within tolerance) and sits on y=0', () => {
    for (const f of furnitureCatalog.filter((x) => x.rule.surface !== 'WALL')) {
      const g = buildFurniture(f.id, f.colors[0].hex);
      const bb = new THREE.Box3().setFromObject(g);
      const size = bb.getSize(new THREE.Vector3());
      expect(size.x, `${f.id} width`).toBeLessThanOrEqual(f.rule.footprint[0] + 0.1);
      expect(size.z, `${f.id} depth`).toBeLessThanOrEqual(f.rule.footprint[1] + 0.1);
      expect(size.y, `${f.id} height`).toBeLessThanOrEqual(f.height + 0.25);
      expect(Math.abs(bb.min.y), `${f.id} floor contact`).toBeLessThan(0.02);
    }
  });

  it('wall models are centred on their mount point and stay within their declared span', () => {
    for (const f of furnitureCatalog.filter((x) => x.rule.surface === 'WALL')) {
      const g = buildFurniture(f.id, f.colors[0].hex);
      const bb = new THREE.Box3().setFromObject(g);
      const size = bb.getSize(new THREE.Vector3());
      expect(size.x, `${f.id} width`).toBeLessThanOrEqual(f.rule.footprint[0] + 0.15);
      expect(size.y, `${f.id} height`).toBeLessThanOrEqual(f.mount!.h + 0.25);
      expect(size.z, `${f.id} depth`).toBeLessThanOrEqual(0.3);
      expect(Math.abs((bb.min.y + bb.max.y) / 2 - (f.mount!.h > 1 ? 0.05 : 0)), `${f.id} vertical centre`).toBeLessThan(0.3);
    }
  });

  it('reuses cached geometry/materials between instances', () => {
    const a = buildFurniture('chair', '#ffb3cf');
    const b = buildFurniture('chair', '#ffb3cf');
    expect((a.children[0] as THREE.Mesh).geometry).toBe((b.children[0] as THREE.Mesh).geometry);
    expect((a.children[0] as THREE.Mesh).material).toBe((b.children[0] as THREE.Mesh).material);
  });

  it('resolves colour variants and falls back to the default', () => {
    expect(furnitureColor('bed', 'c1')).toBe('#a6e6d2');
    expect(furnitureColor('bed', 'bogus')).toBe('#ffb3cf');
  });
});
