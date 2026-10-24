/**
 * Brush model for the statue game: paint is picked up from pots, mixes subtractively, thins with water and runs out
 * as the child paints, so the brush has to be dipped again. Pure functions, no rendering.
 */
export type Rgb = [number, number, number];

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toSrgb = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

export function hexToLinear(hex: string): Rgb {
  const n = parseInt(hex.replace('#', ''), 16);
  return [toLinear(((n >> 16) & 255) / 255), toLinear(((n >> 8) & 255) / 255), toLinear((n & 255) / 255)];
}
export function linearToHex(c: Rgb): string {
  const h = (v: number) => Math.round(Math.min(1, Math.max(0, toSrgb(v))) * 255).toString(16).padStart(2, '0');
  return `#${h(c[0])}${h(c[1])}${h(c[2])}`;
}

/** Brush heads: look of the stamp and how fast it uses paint. */
export type BrushKind = 'round' | 'flat' | 'fine' | 'dots' | 'fan';
export const BRUSH_KINDS: { id: BrushKind; name: string; use: number }[] = [
  { id: 'round', name: 'Cọ tròn', use: 1 },
  { id: 'flat', name: 'Cọ dẹt', use: 1.25 },
  { id: 'fine', name: 'Cọ nhỏ', use: 0.6 },
  { id: 'dots', name: 'Cọ chấm', use: 0.7 },
  { id: 'fan', name: 'Cọ quạt', use: 1.1 },
];
const useOf = (k: BrushKind) => BRUSH_KINDS.find((x) => x.id === k)?.use ?? 1;

export interface BrushState {
  /** Amount of pigment on the bristles, 0..1 (also the weight of the colour mix). */
  load: number;
  /** Sum of weight × ln(linear colour) of everything dipped: the mix is the weighted geometric mean (subtractive). */
  logMix: Rgb;
  /** Water on the bristles, 0..1: thins the paint. */
  water: number;
  /** World-space radius of the stroke. */
  radius: number;
  kind: BrushKind;
}

export const CAPACITY = 1;
export const DIP_DOSE = 0.5;
export const WATER_DOSE = 0.5;
/** Pigment used per world unit of stroke at radius 1; a wider brush uses proportionally more. */
export const USE_RATE = 0.4 / 3;
export const EMPTY_BELOW = 0.02;

export const newBrush = (radius = 0.2, kind: BrushKind = 'round'): BrushState => ({ load: 0, logMix: [0, 0, 0], water: 0, radius, kind });

const LN_FLOOR = 0.02; // pure black channels would zero the whole mix

/** Dip into a pot: adds pigment of that colour to what is already on the brush (mixing). */
export function dip(b: BrushState, hex: string, dose = DIP_DOSE): BrushState {
  const lin = hexToLinear(hex);
  let load = b.load + dose;
  const logMix: Rgb = [b.logMix[0] + dose * Math.log(Math.max(lin[0], LN_FLOOR)), b.logMix[1] + dose * Math.log(Math.max(lin[1], LN_FLOOR)), b.logMix[2] + dose * Math.log(Math.max(lin[2], LN_FLOOR))];
  if (load > CAPACITY) {
    // the bristles are full: keep the composition, scale it down to capacity
    const k = CAPACITY / load;
    load = CAPACITY;
    return { ...b, load, logMix: [logMix[0] * k, logMix[1] * k, logMix[2] * k] };
  }
  return { ...b, load, logMix };
}

export const addWater = (b: BrushState, dose = WATER_DOSE): BrushState => ({ ...b, water: Math.min(1, b.water + dose) });
/** Rinse: clean brush, no pigment, no water. */
export const wash = (b: BrushState): BrushState => newBrush(b.radius, b.kind);
export const withRadius = (b: BrushState, radius: number): BrushState => ({ ...b, radius });
export const withKind = (b: BrushState, kind: BrushKind): BrushState => ({ ...b, kind });
export const withWater = (b: BrushState, water: number): BrushState => ({ ...b, water: Math.min(1, Math.max(0, water)) });

export const isEmpty = (b: BrushState) => b.load < EMPTY_BELOW;

/** The mixed colour as sRGB hex ('#ffffff' for a clean brush). */
export function brushColor(b: BrushState): string {
  if (b.load <= 1e-6) return '#ffffff';
  return linearToHex([Math.exp(b.logMix[0] / b.load), Math.exp(b.logMix[1] / b.load), Math.exp(b.logMix[2] / b.load)]);
}

/** How strongly the paint covers: full-strength pigment is strong, more water makes it a thin wash. 0 when empty. */
export function opacity(b: BrushState): number {
  if (isEmpty(b)) return 0;
  const strength = Math.min(1, b.load / 0.35); // a nearly dry brush gets faint before it stops
  const thin = 1 - 0.65 * b.water;
  return Math.max(0.12, Math.min(0.92, 0.92 * strength * thin));
}

/**
 * Spend pigment (and a little water) for a stroke of `length` world units. Returns the new brush and how much of that
 * length could actually be painted before it ran dry.
 */
export function consume(b: BrushState, length: number): { brush: BrushState; painted: number } {
  if (length <= 0 || isEmpty(b)) return { brush: b, painted: 0 };
  const cost = length * b.radius * USE_RATE * useOf(b.kind);
  const spend = Math.min(cost, b.load);
  const painted = cost > 0 ? length * (spend / cost) : 0;
  const keep = (b.load - spend) / b.load;
  return {
    brush: { ...b, load: b.load - spend, logMix: [b.logMix[0] * keep, b.logMix[1] * keep, b.logMix[2] * keep], water: Math.max(0, b.water - painted * 0.08) },
    painted,
  };
}

/** Vietnamese name of a colour, for the mascot to say ("màu cam!"). */
export function colorName(hex: string): string {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d > 0) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  if (l > 0.93) return 'trắng';
  if (l < 0.12) return 'đen';
  if (s < 0.14) return 'xám';
  if (h < 12 || h >= 345) return l > 0.72 ? 'hồng' : 'đỏ';
  if (h < 45) return l < 0.45 ? 'nâu' : l > 0.8 ? 'be' : 'cam';
  if (h < 68) return 'vàng';
  if (h < 150) return 'xanh lá';
  if (h < 190) return 'xanh ngọc';
  if (h < 255) return 'xanh dương';
  if (h < 290) return 'tím';
  return l < 0.35 ? 'tím' : 'hồng';
}

export const PIGMENTS = [
  { id: 'red', hex: '#e8413c', name: 'đỏ' },
  { id: 'orange', hex: '#f59a23', name: 'cam' },
  { id: 'yellow', hex: '#f7d428', name: 'vàng' },
  { id: 'green', hex: '#35b45c', name: 'xanh lá' },
  { id: 'blue', hex: '#2f7de1', name: 'xanh dương' },
  { id: 'purple', hex: '#8a55c8', name: 'tím' },
  { id: 'pink', hex: '#f784b3', name: 'hồng' },
  { id: 'brown', hex: '#8b5a35', name: 'nâu' },
  { id: 'white', hex: '#fbfbfb', name: 'trắng' },
] as const;
