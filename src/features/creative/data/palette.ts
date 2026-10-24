/** 14 big, friendly colours (no reading needed). */
export const PALETTE = ['#ff6b6b', '#ff9f43', '#ffd93d', '#a8e063', '#4cd97b', '#3dd6c6', '#4dabf7', '#5c7cfa', '#b197fc', '#ff8fc8', '#f06595', '#a47551', '#adb5bd', '#ffffff'] as const;
export const COLOR_NAMES: Record<string, string> = { '#ff6b6b': 'đỏ', '#ff9f43': 'cam', '#ffd93d': 'vàng', '#a8e063': 'xanh lá non', '#4cd97b': 'xanh lá', '#3dd6c6': 'xanh ngọc', '#4dabf7': 'xanh da trời', '#5c7cfa': 'xanh dương', '#b197fc': 'tím', '#ff8fc8': 'hồng', '#f06595': 'hồng đậm', '#a47551': 'nâu', '#adb5bd': 'xám', '#ffffff': 'trắng' };
export const BRUSH_SIZES = [{ id: 's', label: 'Nhỏ', w: 16 }, { id: 'm', label: 'Vừa', w: 30 }, { id: 'l', label: 'To', w: 50 }] as const;

/** The 24-colour pencil box of the colouring studio: bright cartoon colours, light to dark within each hue. */
export const PENCILS = [
  { color: '#e8392b', name: 'đỏ' }, { color: '#ff6a3d', name: 'đỏ cam' }, { color: '#ff9f1c', name: 'cam' }, { color: '#ffc928', name: 'vàng đậm' },
  { color: '#ffe94a', name: 'vàng' }, { color: '#c6e03b', name: 'xanh chanh' }, { color: '#8cc63f', name: 'xanh lá non' }, { color: '#3fae49', name: 'xanh lá' },
  { color: '#1b8a5a', name: 'xanh lá đậm' }, { color: '#21c4b8', name: 'xanh ngọc' }, { color: '#3fb4f5', name: 'xanh da trời' }, { color: '#3b82f0', name: 'xanh dương' },
  { color: '#2c4cc2', name: 'xanh chàm' }, { color: '#7b4fe0', name: 'tím xanh' }, { color: '#a43fd6', name: 'tím' }, { color: '#e84aa8', name: 'hồng đậm' },
  { color: '#ff8fc8', name: 'hồng' }, { color: '#ffc9d9', name: 'hồng phấn' }, { color: '#f6c9a0', name: 'màu da' }, { color: '#c98a5a', name: 'nâu sáng' },
  { color: '#8a5a3c', name: 'nâu' }, { color: '#9aa0a6', name: 'xám' }, { color: '#2b2b33', name: 'đen' }, { color: '#ffffff', name: 'trắng' },
] as const;
export const PENCIL_COLORS: readonly string[] = PENCILS.map((p) => p.color);
export const PENCIL_NAMES: Record<string, string> = Object.fromEntries(PENCILS.map((p) => [p.color, p.name]));
/** Colouring is always done with one brush: medium width, in artwork units. */
export const BRUSH_WIDTH = 30;
