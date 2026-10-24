import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { findFurniture } from '@/features/shop/catalog';

/**
 * Procedural, toy-like furniture (rounded primitives, pastel palette) built in plain three.js so the same builder
 * serves the R3F scene and the offscreen shop/inventory thumbnails. These are code-generated stand-ins until the
 * approved GLB art is delivered (see plan §4.4); the rest of the pipeline only depends on `buildFurniture`'s footprint.
 *
 * Geometries and materials are cached and bounded (finite shapes × finite colours) — instances never allocate new
 * GPU resources, so entering/leaving rooms cannot leak.
 */
const geoCache = new Map<string, THREE.BufferGeometry>();
const matCache = new Map<string, THREE.Material>();

const box = (w: number, h: number, d: number, r = 0.03) => {
  const key = `b:${w}:${h}:${d}:${r}`;
  let g = geoCache.get(key);
  if (!g) geoCache.set(key, (g = new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001))));
  return g;
};
const cyl = (rt: number, rb: number, h: number, seg = 20) => {
  const key = `c:${rt}:${rb}:${h}:${seg}`;
  let g = geoCache.get(key);
  if (!g) geoCache.set(key, (g = new THREE.CylinderGeometry(rt, rb, h, seg)));
  return g;
};
const sph = (r: number) => {
  const key = `s:${r}`;
  let g = geoCache.get(key);
  if (!g) geoCache.set(key, (g = new THREE.SphereGeometry(r, 16, 12)));
  return g;
};
const mat = (hex: string, opts: { emissive?: string } = {}) => {
  const key = `${hex}:${opts.emissive ?? ''}`;
  let m = matCache.get(key);
  if (!m) matCache.set(key, (m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.75, metalness: 0, emissive: opts.emissive ?? '#000000', emissiveIntensity: opts.emissive ? 0.4 : 0 })));
  return m;
};
const shade = (hex: string, amount: number) => {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  return `#${c.setHSL(hsl.h, hsl.s, Math.min(1, Math.max(0, hsl.l + amount))).getHexString()}`;
};

const WOOD = '#e7c8a0';
const WOOD_DARK = '#c9a27a';
const WHITE = '#fffaf2';

function add(group: THREE.Group, geo: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  group.add(m);
  return m;
}

const bedBase = (hex: string, opts: { bear?: boolean; bunk?: boolean } = {}) => {
  const g = new THREE.Group();
  const post = mat(WOOD);
  if (opts.bunk) {
    for (const [x, z] of [[-0.72, -0.46], [0.72, -0.46], [-0.72, 0.46], [0.72, 0.46]] as const) add(g, box(0.07, 1.35, 0.07, 0.02), post, x, 0.675, z);
    add(g, box(1.5, 0.12, 1, 0.03), mat(WOOD), 0, 0.14, 0);
    add(g, box(1.38, 0.16, 0.9, 0.07), mat(WHITE), 0, 0.28, 0);
    add(g, box(0.85, 0.06, 0.92, 0.03), mat(hex), 0.28, 0.38, 0);
    add(g, box(1.5, 0.12, 1, 0.03), mat(WOOD), 0, 0.84, 0);
    add(g, box(1.38, 0.16, 0.9, 0.07), mat(WHITE), 0, 0.98, 0);
    add(g, box(0.85, 0.06, 0.92, 0.03), mat(shade(hex, -0.08)), 0.28, 1.08, 0);
    add(g, box(1.5, 0.22, 0.04, 0.02), mat(shade(hex, 0.05)), 0, 1.2, 0.5);
    for (let i = 0; i < 4; i++) add(g, box(0.22, 0.04, 0.04, 0.01), mat(WOOD_DARK), 0.6, 0.2 + i * 0.22, 0.52); // ladder rungs on the front
    add(g, box(0.05, 1.0, 0.05, 0.01), mat(WOOD_DARK), 0.48, 0.55, 0.52);
    add(g, box(0.05, 1.0, 0.05, 0.01), mat(WOOD_DARK), 0.72, 0.55, 0.52);
    return g;
  }
  add(g, box(1.5, 0.22, 1), mat(WOOD), 0, 0.11, 0);
  add(g, box(1.4, 0.2, 0.9, 0.08), mat(WHITE), 0.02, 0.32, 0);
  add(g, box(0.9, 0.08, 0.92, 0.04), mat(hex), 0.28, 0.46, 0);
  add(g, box(0.38, 0.12, 0.62, 0.06), mat(WHITE), -0.5, 0.48, 0);
  add(g, box(0.08, opts.bear ? 0.7 : 0.62, 1, 0.04), mat(shade(hex, -0.08)), -0.71, opts.bear ? 0.35 : 0.31, 0);
  add(g, box(0.06, 0.4, 1, 0.03), mat(shade(hex, -0.08)), 0.72, 0.2, 0);
  if (opts.bear) {
    const brown = mat('#d9a066');
    add(g, sph(0.15), brown, -0.65, 0.82, 0);
    add(g, sph(0.06), brown, -0.65, 0.96, -0.12);
    add(g, sph(0.06), brown, -0.65, 0.96, 0.12);
    add(g, sph(0.06), mat('#fff3e0'), -0.56, 0.79, 0);
    add(g, sph(0.02), mat('#4a3040'), -0.53, 0.79, 0);
    add(g, sph(0.02), mat('#4a3040'), -0.52, 0.86, -0.05);
    add(g, sph(0.02), mat('#4a3040'), -0.52, 0.86, 0.05);
  }
  return g;
};
const plushBody = (g: THREE.Group, hex: string, ears: 'round' | 'long') => {
  const m = mat(hex);
  const light = mat(shade(hex, 0.18));
  add(g, sph(0.2), m, 0, 0.22, 0);
  add(g, sph(0.15), m, 0, 0.46, 0);
  if (ears === 'round') {
    add(g, sph(0.065), m, -0.11, 0.6, 0);
    add(g, sph(0.065), m, 0.11, 0.6, 0);
  } else {
    add(g, cyl(0.04, 0.05, 0.28, 10), m, -0.07, 0.7, 0);
    add(g, cyl(0.04, 0.05, 0.28, 10), m, 0.07, 0.7, 0);
  }
  add(g, sph(0.09), light, 0, 0.18, 0.15);
  add(g, sph(0.06), light, 0, 0.43, 0.12);
  add(g, sph(0.02), mat('#4a3040'), -0.05, 0.5, 0.13);
  add(g, sph(0.02), mat('#4a3040'), 0.05, 0.5, 0.13);
  add(g, sph(0.035), m, -0.2, 0.28, 0.04);
  add(g, sph(0.035), m, 0.2, 0.28, 0.04);
  add(g, sph(0.05), m, -0.11, 0.04, 0.1);
  add(g, sph(0.05), m, 0.11, 0.04, 0.1);
};
const plantBase = (hex: string, big: boolean) => {
  const g = new THREE.Group();
  const leaf = mat(hex);
  add(g, cyl(big ? 0.2 : 0.16, big ? 0.15 : 0.12, big ? 0.3 : 0.26, 18), mat('#f4b79a'), 0, big ? 0.15 : 0.13, 0);
  add(g, cyl(big ? 0.19 : 0.15, big ? 0.19 : 0.15, 0.03, 18), mat('#7a5a44'), 0, big ? 0.3 : 0.26, 0);
  const blobs: [number, number, number, number][] = big ? [[0, 0.75, 0, 0.3], [-0.18, 1.0, 0.05, 0.22], [0.2, 1.05, -0.04, 0.22], [0, 1.3, 0, 0.22], [0.12, 0.55, 0.15, 0.17]] : [[0, 0.5, 0, 0.2], [-0.12, 0.64, 0.04, 0.14], [0.13, 0.66, -0.02, 0.14], [0, 0.8, 0, 0.13]];
  add(g, cyl(0.02, 0.025, big ? 0.7 : 0.3, 8), mat('#6fa86f'), 0, big ? 0.6 : 0.4, 0);
  for (const [x, y, z, r] of blobs) add(g, sph(r), leaf, x, y, z);
  return g;
};
const rug = (hex: string, shape: 'flower' | 'round' | 'rect') => {
  const g = new THREE.Group();
  const m = mat(hex);
  const rim = mat(shade(hex, -0.07));
  const y = 0.015;
  if (shape === 'flower') {
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI * 2) / 8;
      add(g, cyl(0.3, 0.3, 0.03, 24), m, Math.cos(a) * 0.5, y, Math.sin(a) * 0.5);
    }
    add(g, cyl(0.38, 0.38, 0.034, 28), mat('#fff3e0'), 0, y + 0.002, 0);
    add(g, cyl(0.2, 0.2, 0.038, 24), mat('#ffd25e'), 0, y + 0.004, 0);
  } else if (shape === 'round') {
    add(g, cyl(0.7, 0.7, 0.03, 40), m, 0, y, 0);
    add(g, cyl(0.5, 0.5, 0.034, 40), rim, 0, y + 0.002, 0);
    add(g, cyl(0.3, 0.3, 0.038, 40), m, 0, y + 0.004, 0);
  } else {
    add(g, box(1.8, 0.03, 1.1, 0.012), m, 0, y, 0);
    add(g, box(1.5, 0.034, 0.8, 0.012), rim, 0, y + 0.002, 0);
  }
  return g;
};

const BUILDERS: Record<string, (hex: string) => THREE.Group> = {
  bed: (hex) => bedBase(hex),
  'bed-blue': (hex) => bedBase(hex),
  'bed-bear': (hex) => bedBase(hex, { bear: true }),
  'bed-bunk': (hex) => bedBase(hex, { bunk: true }),
  bookshelf(hex) {
    const g = new THREE.Group();
    add(g, box(1, 1.45, 0.4, 0.04), mat(WOOD), 0, 0.725, 0);
    add(g, box(0.9, 1.35, 0.06, 0.02), mat(shade(hex, -0.05)), 0, 0.725, -0.15);
    for (let i = 0; i < 4; i++) add(g, box(0.92, 0.04, 0.34, 0.01), mat(WOOD_DARK), 0, 0.05 + i * 0.4, 0.02);
    const books = ['#ffb3cf', '#a6e6d2', '#b3dcff', '#ffe39a', '#d9b8f0'];
    for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) add(g, box(0.1, 0.24 + ((i + r) % 3) * 0.04, 0.2, 0.015), mat(books[(i + r * 2) % 5]), -0.34 + i * 0.14, 0.2 + r * 0.4 + 0.07, 0.04);
    return g;
  },
  nightstand(hex) {
    const g = new THREE.Group();
    add(g, box(0.5, 0.5, 0.45, 0.04), mat(hex), 0, 0.25, 0);
    add(g, box(0.52, 0.04, 0.47, 0.02), mat(shade(hex, -0.08)), 0, 0.5, 0);
    add(g, box(0.4, 0.14, 0.02, 0.01), mat(shade(hex, -0.12)), 0, 0.36, 0.23);
    add(g, box(0.4, 0.14, 0.02, 0.01), mat(shade(hex, -0.12)), 0, 0.16, 0.23);
    add(g, sph(0.025), mat(WHITE), 0, 0.36, 0.25);
    add(g, sph(0.025), mat(WHITE), 0, 0.16, 0.25);
    return g;
  },
  'lamp-floor'(hex) {
    const g = new THREE.Group();
    add(g, cyl(0.15, 0.17, 0.05, 24), mat(WOOD_DARK), 0, 0.025, 0);
    add(g, cyl(0.02, 0.02, 1.0, 10), mat(WOOD_DARK), 0, 0.55, 0);
    add(g, cyl(0.12, 0.2, 0.28, 28), mat(hex, { emissive: '#fff1c4' }), 0, 1.15, 0);
    return g;
  },
  'rug-flower': (hex) => rug(hex, 'flower'),
  'rug-round': (hex) => rug(hex, 'round'),
  'rug-rect': (hex) => rug(hex, 'rect'),
  plant: (hex) => plantBase(hex, false),
  'plant-big': (hex) => plantBase(hex, true),
  teddy(hex) {
    const g = new THREE.Group();
    plushBody(g, hex, 'round');
    return g;
  },
  'bunny-plush'(hex) {
    const g = new THREE.Group();
    plushBody(g, hex, 'long');
    return g;
  },
  frame(hex) {
    // WALL item: the model is centred on its mount point (y = 0 is the middle of the frame)
    const g = new THREE.Group();
    add(g, box(0.8, 0.8, 0.05, 0.03), mat(WOOD), 0, 0, 0);
    add(g, box(0.64, 0.64, 0.02, 0.02), mat(WHITE), 0, 0, 0.03);
    ['#ff9aa8', '#ffd25e', '#9edba0', '#9fd0ff'].forEach((c, i) => add(g, cyl(0.26 - i * 0.05, 0.26 - i * 0.05, 0.012, 24), mat(c), 0, -0.1, 0.045 + i * 0.002).rotation.set(Math.PI / 2, 0, 0));
    add(g, box(0.64, 0.2, 0.01, 0.005), mat(shade(hex, 0.2)), 0, -0.22, 0.05);
    return g;
  },
  curtain(hex) {
    // WALL item: a window with a curtain on each side, centred on its mount point
    const g = new THREE.Group();
    add(g, box(0.95, 1.1, 0.05, 0.03), mat(WHITE), 0, 0.1, -0.01);
    add(g, box(0.8, 0.95, 0.02, 0.02), mat('#bfe3ff'), 0, 0.1, 0.02);
    add(g, box(0.02, 0.95, 0.02, 0.005), mat(WHITE), 0, 0.1, 0.035);
    add(g, box(0.8, 0.02, 0.02, 0.005), mat(WHITE), 0, 0.1, 0.035);
    for (const sx of [-1, 1]) {
      add(g, box(0.3, 1.55, 0.07, 0.03), mat(hex), sx * 0.46, -0.05, 0.05);
      add(g, box(0.02, 1.5, 0.02, 0.005), mat(shade(hex, -0.1)), sx * 0.46, -0.05, 0.09);
    }
    add(g, cyl(0.02, 0.02, 1.3, 10), mat(WOOD_DARK), 0, 0.78, 0.09).rotation.set(0, 0, Math.PI / 2);
    return g;
  },
  desk(hex) {
    const g = new THREE.Group();
    add(g, box(1, 0.06, 0.75, 0.03), mat(hex), 0, 0.67, 0);
    for (const [x, z] of [[-0.44, -0.31], [0.44, -0.31], [-0.44, 0.31], [0.44, 0.31]] as const) add(g, box(0.06, 0.64, 0.06, 0.02), mat(WOOD), x, 0.32, z);
    add(g, box(0.38, 0.22, 0.6, 0.03), mat(shade(hex, -0.06)), 0.28, 0.5, 0);
    add(g, sph(0.025), mat(WHITE), 0.28, 0.5, 0.31);
    return g;
  },
  chair(hex) {
    const g = new THREE.Group();
    add(g, box(0.5, 0.08, 0.5, 0.04), mat(hex), 0, 0.4, 0);
    for (const [x, z] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]] as const) add(g, box(0.05, 0.37, 0.05, 0.02), mat(WOOD), x, 0.185, z);
    add(g, box(0.5, 0.36, 0.06, 0.03), mat(shade(hex, -0.06)), 0, 0.62, -0.22);
    return g;
  },
  wardrobe(hex) {
    const g = new THREE.Group();
    add(g, box(1, 1.5, 0.5, 0.05), mat(hex), 0, 0.75, 0);
    add(g, box(0.015, 1.36, 0.02, 0.005), mat(shade(hex, -0.18)), 0, 0.75, 0.255);
    add(g, box(1.06, 0.08, 0.56, 0.03), mat(shade(hex, -0.08)), 0, 1.52, 0);
    add(g, sph(0.035), mat(WHITE), -0.07, 0.75, 0.265);
    add(g, sph(0.035), mat(WHITE), 0.07, 0.75, 0.265);
    return g;
  },
  lamp(hex) {
    const g = new THREE.Group();
    add(g, cyl(0.1, 0.11, 0.04), mat(WOOD_DARK), 0, 0.02, 0);
    add(g, cyl(0.015, 0.015, 0.2), mat(WOOD_DARK), 0, 0.14, 0);
    add(g, cyl(0.07, 0.12, 0.17, 24), mat(hex, { emissive: '#fff1c4' }), 0, 0.3, 0);
    return g;
  },
};

export function buildFurniture(furnitureId: string, hex: string): THREE.Group {
  const build = BUILDERS[furnitureId];
  if (!build) throw new Error(`No model builder for furniture "${furnitureId}"`);
  return build(hex);
}

export const furnitureColor = (furnitureId: string, variantId: string): string => {
  const item = findFurniture(furnitureId);
  return (item?.colors.find((c) => c.id === variantId) ?? item?.colors[0])?.hex ?? '#ffb3cf';
};
export const hasBuilder = (id: string) => id in BUILDERS;
