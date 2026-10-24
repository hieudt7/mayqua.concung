import { describe, expect, it } from 'vitest';
import { BRUSH_KINDS, addWater, brushColor, colorName, withKind, consume, dip, hexToLinear, isEmpty, newBrush, opacity, wash, CAPACITY } from './brush';

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

describe('brush', () => {
  it('a clean brush is empty and paints nothing', () => {
    const b = newBrush();
    expect(isEmpty(b)).toBe(true);
    expect(opacity(b)).toBe(0);
    expect(consume(b, 3).painted).toBe(0);
  });
  it('takes the colour of the pot it was dipped in', () => {
    const [r, g, bl] = rgb(brushColor(dip(newBrush(), '#2f7de1')));
    expect(bl).toBeGreaterThan(r);
    expect(Math.abs(rgb(brushColor(dip(newBrush(), '#e8413c')))[0] - 0xe8)).toBeLessThan(3);
    expect(g).toBeGreaterThan(0);
  });
  it('mixes subtractively: yellow + blue is green, red + yellow is orange', () => {
    const green = rgb(brushColor(dip(dip(newBrush(), '#f7d428'), '#2f7de1')));
    expect(green[1]).toBeGreaterThan(green[0]);
    expect(green[1]).toBeGreaterThan(green[2]);
    const orange = rgb(brushColor(dip(dip(newBrush(), '#e8413c'), '#f7d428')));
    expect(orange[0]).toBeGreaterThan(orange[1]);
    expect(orange[1]).toBeGreaterThan(orange[2]);
  });
  it('holds at most its capacity and keeps the mix when full', () => {
    let b = newBrush();
    for (let i = 0; i < 6; i++) b = dip(b, '#e8413c');
    expect(b.load).toBe(CAPACITY);
    expect(brushColor(b)).toBe(brushColor(dip(newBrush(), '#e8413c')));
  });
  it('runs dry with use, and a wider brush runs dry sooner', () => {
    const full = dip(dip(newBrush(0.2), '#e8413c'), '#e8413c');
    const a = consume(full, 2);
    expect(a.brush.load).toBeLessThan(full.load);
    expect(a.painted).toBe(2);
    let narrow = full;
    let wide = { ...full, radius: 0.4 };
    let nLen = 0;
    let wLen = 0;
    while (!isEmpty(narrow)) { const r = consume(narrow, 0.5); narrow = r.brush; nLen += r.painted; }
    while (!isEmpty(wide)) { const r = consume(wide, 0.5); wide = r.brush; wLen += r.painted; }
    expect(wLen).toBeLessThan(nLen);
    expect(consume(wide, 1).painted).toBe(0);
  });
  it('reports only the length it could paint when it empties mid-stroke', () => {
    const b = dip(newBrush(0.3), '#e8413c', 0.1);
    const r = consume(b, 10);
    expect(r.painted).toBeLessThan(10);
    expect(r.painted).toBeGreaterThan(0);
    expect(isEmpty(r.brush)).toBe(true);
  });
  it('water thins the paint (lower opacity); a nearly dry brush gets faint', () => {
    const b = dip(dip(newBrush(), '#2f7de1'), '#2f7de1');
    expect(opacity(addWater(b, 1))).toBeLessThan(opacity(b));
    expect(opacity(dip(newBrush(), '#2f7de1', 0.05))).toBeLessThan(opacity(b));
  });
  it('washing gives a clean brush and keeps the size', () => {
    const w = wash(dip(newBrush(0.33), '#e8413c'));
    expect(isEmpty(w)).toBe(true);
    expect(w.radius).toBe(0.33);
    expect(hexToLinear('#ffffff')).toEqual([1, 1, 1]);
  });
  it('a fine brush spends less paint than a flat one over the same stroke', () => {
    const full = dip(dip(newBrush(0.2), '#e8413c'), '#e8413c');
    const fine = consume(withKind(full, 'fine'), 1).brush.load;
    const flat = consume(withKind(full, 'flat'), 1).brush.load;
    expect(fine).toBeGreaterThan(flat);
    expect(BRUSH_KINDS).toHaveLength(5);
  });
  it('names colours in Vietnamese', () => {
    expect(colorName('#e8413c')).toBe('đỏ');
    expect(colorName('#f59a23')).toBe('cam');
    expect(colorName('#f7d428')).toBe('vàng');
    expect(colorName('#35b45c')).toBe('xanh lá');
    expect(colorName('#2f7de1')).toBe('xanh dương');
    expect(colorName('#8a55c8')).toBe('tím');
    expect(colorName('#f784b3')).toBe('hồng');
    expect(colorName('#8b5a35')).toBe('nâu');
    expect(colorName('#fbfbfb')).toBe('trắng');
    expect(colorName('#808080')).toBe('xám');
  });
});
