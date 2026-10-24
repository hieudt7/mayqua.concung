import * as THREE from 'three';
import { TEX, type Rect } from './atlas';

/** Plaster colour of an unpainted statue (cream white). */
export const PLASTER = '#fbf4e8';
const PL = [parseInt(PLASTER.slice(1, 3), 16), parseInt(PLASTER.slice(3, 5), 16), parseInt(PLASTER.slice(5, 7), 16)];

/** One 128×128 piece of the texture, before and after a stroke (history stores only the pieces a stroke touched). */
export interface Tile {
  x: number;
  y: number;
  w: number;
  h: number;
  before: ImageData;
  after: ImageData;
}
export interface Patch {
  tiles: Tile[];
  /** Memory held by this patch, for the history budget. */
  bytes: number;
}
const TILE = 128;
/** Where a part lives in the texture. `turnPx` = texels of one full turn of u: a dab crossing the seam reappears that far away. */
export interface Cell {
  rect: Rect;
  wrapU: boolean;
  turnPx: number;
  islands?: Uint16Array;
}

const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

/**
 * The statue's paint texture: one canvas, painted with soft round dabs. A dab is clipped to the cell of the part it
 * landed on, so paint can never bleed onto another part; dabs near a wrapped part's seam are repeated on the other
 * side so a stroke crosses the seam without a gap. Strokes are recorded as before/after patches for undo/redo.
 */
export class TexturePainter {
  readonly canvas: HTMLCanvasElement;
  readonly texture: THREE.CanvasTexture;
  private ctx: CanvasRenderingContext2D;
  private backup: HTMLCanvasElement;
  private bctx: CanvasRenderingContext2D;
  private touched = new Set<number>();

  constructor(readonly size = TEX) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.canvas.height = size;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true })!;
    this.backup = document.createElement('canvas');
    this.backup.width = this.backup.height = size;
    this.bctx = this.backup.getContext('2d', { willReadFrequently: true })!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.generateMipmaps = false;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.anisotropy = 4;
    this.fillBase();
  }

  private fillBase() {
    this.ctx.globalCompositeOperation = 'source-over';
    this.ctx.fillStyle = PLASTER;
    this.ctx.fillRect(0, 0, this.size, this.size);
    this.texture.needsUpdate = true;
  }

  beginStroke() {
    this.bctx.drawImage(this.canvas, 0, 0);
    this.touched.clear();
  }

  private grow(x: number, y: number, r: number) {
    const per = this.size / TILE;
    const tx0 = Math.max(0, Math.floor((x - r) / TILE));
    const tx1 = Math.min(per - 1, Math.floor((x + r) / TILE));
    const ty0 = Math.max(0, Math.floor((y - r) / TILE));
    const ty1 = Math.min(per - 1, Math.floor((y + r) / TILE));
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) this.touched.add(ty * per + tx);
  }

  private disc(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number, hard = 0.75) {
    const g = ctx.createRadialGradient(x, y, r * 0.25, x, y, r);
    g.addColorStop(0, rgba(color, alpha));
    g.addColorStop(hard, rgba(color, alpha * 0.85));
    g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  /** One stamp of the chosen brush head at (x, y) texels. */
  private stamp(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number, kind: string) {
    switch (kind) {
      case 'flat':
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(1.35, 0.7);
        this.disc(ctx, 0, 0, r, color, alpha);
        ctx.restore();
        break;
      case 'fine':
        this.disc(ctx, x, y, r * 0.55, color, alpha, 0.9);
        break;
      case 'dots': {
        // a sponge: a few separate speckles inside the radius (placement hashed from the position: repeatable, never uniform)
        let h = Math.imul(Math.round(x * 7) ^ Math.round(y * 13), 2654435761);
        const rnd = () => ((h = Math.imul(h ^ (h >>> 15), 2246822519) ^ (h >>> 13)) >>> 0) / 4294967296;
        for (let i = 0; i < 6; i++) {
          const a = rnd() * Math.PI * 2;
          const d = Math.sqrt(rnd()) * r;
          this.disc(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d, r * 0.2, color, Math.min(1, alpha * 1.4), 0.9);
        }
        break;
      }
      case 'fan':
        for (let i = -2; i <= 2; i++) {
          const a = (i * Math.PI) / 7;
          this.disc(ctx, x + Math.sin(a) * r * 0.95, y - (1 - Math.cos(a)) * r * 0.6, r * 0.3, color, alpha, 0.85);
        }
        break;
      default:
        this.disc(ctx, x, y, r, color, alpha);
    }
  }

  /** One soft dab at global UV (u, v) with a radius in texels. */
  private scratch: HTMLCanvasElement | null = null;
  private maskCv: HTMLCanvasElement | null = null;

  /** A dab confined to one UV island: drawn on a scratch canvas, cut with the island's texels, then composited. */
  private islandDab(cell: Cell, island: number, x: number, y: number, radius: number, color: string, alpha: number, kind: string) {
    const r = Math.min(160, Math.ceil(radius * 1.5) + 2);
    const x0 = Math.max(0, Math.floor(x - r));
    const y0 = Math.max(0, Math.floor(y - r));
    const w = Math.min(this.size, Math.floor(x + r)) - x0;
    const h = Math.min(this.size, Math.floor(y + r)) - y0;
    if (w <= 0 || h <= 0) return;
    const mk = () => { const c = document.createElement('canvas'); c.width = c.height = 340; return c; };
    this.scratch ??= mk();
    this.maskCv ??= mk();
    const sctx = this.scratch.getContext('2d')!;
    const mctx = this.maskCv.getContext('2d')!;
    sctx.globalCompositeOperation = 'source-over';
    sctx.clearRect(0, 0, 340, 340);
    this.stamp(sctx, x - x0, y - y0, radius, color, alpha, kind);
    const md = mctx.createImageData(w, h);
    const ids = cell.islands!;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) md.data[(j * w + i) * 4 + 3] = ids[(y0 + j) * this.size + x0 + i] === island ? 255 : 0;
    mctx.clearRect(0, 0, 340, 340);
    mctx.putImageData(md, 0, 0);
    sctx.globalCompositeOperation = 'destination-in';
    sctx.drawImage(this.maskCv, 0, 0);
    sctx.globalCompositeOperation = 'source-over';
    this.ctx.drawImage(this.scratch, 0, 0, w, h, x0, y0, w, h);
    this.grow(x, y, r);
    this.texture.needsUpdate = true;
  }

  dab(cell: Cell, u: number, v: number, radius: number, color: string, alpha: number, kind = 'round', island = 0) {
    const x = u * this.size;
    const y = (1 - v) * this.size;
    if (cell.islands && island) return this.islandDab(cell, island, x, y, Math.min(radius, 100), color, alpha, kind);
    const { x: cx0, y: cy0, w: cw, h: ch } = cell.rect;
    const reach = radius * 1.5;
    const ctx = this.ctx;
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx0, cy0, cw, ch);
    ctx.clip();
    ctx.globalCompositeOperation = 'source-over';
    const shifts = cell.wrapU ? [-cell.turnPx, 0, cell.turnPx] : [0];
    for (const dx of shifts) {
      const px = x + dx;
      if (px + reach < cx0 || px - reach > cx0 + cw) continue;
      this.stamp(ctx, px, y, radius, color, alpha, kind);
      this.grow(px, y, reach + 2);
    }
    ctx.restore();
    this.texture.needsUpdate = true;
  }

  /** Dabs along a straight line in UV space (same part): even coverage without gaps. */
  line(cell: Cell, u0: number, v0: number, u1: number, v1: number, radius: number, color: string, alpha: number, kind = 'round', island = 0) {
    const dx = (u1 - u0) * this.size;
    const dy = (v1 - v0) * this.size;
    const len = Math.hypot(dx, dy);
    const step = Math.max(1, radius * 0.3);
    const n = Math.max(1, Math.ceil(len / step));
    for (let i = 1; i <= n; i++) this.dab(cell, u0 + ((u1 - u0) * i) / n, v0 + ((v1 - v0) * i) / n, radius, color, alpha, kind, island);
  }

  endStroke(): Patch | null {
    const tiles = [...this.touched];
    this.touched.clear();
    return tiles.length ? this.patchOf(tiles) : null;
  }

  private patchOf(indices: number[]): Patch {
    const per = this.size / TILE;
    const tiles: Tile[] = indices.map((i) => {
      const x = (i % per) * TILE;
      const y = Math.floor(i / per) * TILE;
      return { x, y, w: TILE, h: TILE, before: this.bctx.getImageData(x, y, TILE, TILE), after: this.ctx.getImageData(x, y, TILE, TILE) };
    });
    return { tiles, bytes: tiles.length * TILE * TILE * 8 };
  }

  apply(p: Patch, which: 'before' | 'after') {
    for (const tile of p.tiles) this.ctx.putImageData(tile[which], tile.x, tile.y);
    this.texture.needsUpdate = true;
  }

  /** Wipe the whole statue back to plain plaster; returns the patch so it can be undone. */
  clear(): Patch | null {
    this.bctx.drawImage(this.canvas, 0, 0);
    this.fillBase();
    const per = this.size / TILE;
    return this.patchOf(Array.from({ length: per * per }, (_, i) => i));
  }

  /**
   * How much of the statue got painted and with how many different colours. Sampled every 3rd texel; `islands` limits the
   * count to texels that belong to the statue (the rest of the texture is empty space).
   */
  score(islands?: Uint16Array): { coverage: number; colors: number; points: number; stars: 2 | 3 } {
    const d = this.ctx.getImageData(0, 0, this.size, this.size).data;
    let total = 0;
    let painted = 0;
    const hues = new Set<number>();
    for (let y = 0; y < this.size; y += 3)
      for (let x = 0; x < this.size; x += 3) {
        const o = y * this.size + x;
        if (islands && !islands[o]) continue;
        total++;
        const i = o * 4;
        const r = d[i], g = d[i + 1], b = d[i + 2];
        if (Math.abs(r - PL[0]) + Math.abs(g - PL[1]) + Math.abs(b - PL[2]) <= 24) continue;
        painted++;
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        hues.add(mx - mn < 40 ? (mx > 200 ? 100 : mx < 70 ? 101 : 102) : Math.round(((mx === r ? ((g - b) / (mx - mn)) % 6 : mx === g ? (b - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4) * 60 + 360) % 360 / 40));
      }
    const coverage = total ? painted / total : 0;
    const colors = hues.size;
    // Encouraging by design: a child always gets 7–10 out of 10 (a blank statue is never scored: finish needs some paint)
    const effort = Math.min(100, Math.round(Math.min(1, coverage / 0.3) * 70 + Math.min(colors, 5) * 6));
    const points = Math.min(10, Math.round(7 + (effort / 100) * 3));
    return { coverage, colors, points, stars: points >= 9 ? 3 : 2 };
  }

  /** True while still unpainted plaster (sampled). */
  isBlank(): boolean {
    const d = this.ctx.getImageData(0, 0, this.size, this.size).data;
    const base = this.ctx.createImageData(1, 1).data;
    base[0] = PL[0]; base[1] = PL[1]; base[2] = PL[2];
    for (let i = 0; i < d.length; i += 4 * 97) if (Math.abs(d[i] - base[0]) + Math.abs(d[i + 1] - base[1]) + Math.abs(d[i + 2] - base[2]) > 6 && d[i + 3] > 0) return false;
    return true;
  }

  toBlob(type = 'image/webp', quality = 0.9): Promise<Blob | null> {
    return new Promise((res) => this.canvas.toBlob(res, type, quality));
  }

  /** Swap the whole picture for another statue's (decoded first, then drawn in one go: no flash of the old statue's paint). */
  async replaceWith(blob: Blob | null) {
    const img = blob ? await createImageBitmap(blob) : null;
    this.touched.clear();
    this.fillBase();
    if (img) {
      this.ctx.globalCompositeOperation = 'source-over';
      this.ctx.drawImage(img, 0, 0, this.size, this.size);
      img.close?.();
    }
    this.texture.needsUpdate = true;
  }

  async loadBlob(blob: Blob) {
    const img = await createImageBitmap(blob);
    this.ctx.globalCompositeOperation = 'source-over';
    this.ctx.drawImage(img, 0, 0, this.size, this.size);
    img.close?.();
    this.texture.needsUpdate = true;
  }

  /** Undo a dispose (React StrictMode runs effect cleanups once during development and then mounts again). */
  revive() {
    if (this.canvas.width !== 0) return;
    this.canvas.width = this.canvas.height = this.size;
    this.backup.width = this.backup.height = this.size;
    this.fillBase();
  }

  /** Release the texture and every canvas (the pixel buffers are the heavy part). */
  dispose() {
    this.texture.dispose();
    for (const c of [this.canvas, this.backup, this.scratch, this.maskCv]) if (c) c.width = c.height = 0;
    this.touched.clear();
  }
}
