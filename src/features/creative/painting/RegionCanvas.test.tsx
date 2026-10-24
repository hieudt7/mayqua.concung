import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { RegionCanvas } from './RegionCanvas';
import { addStroke, emptyState } from './ops';
import type { ArtDocument } from './types';

const doc: ArtDocument = {
  schemaVersion: 1, id: 'd', revision: 1, title: 'Test', width: 100, height: 100, backgroundColor: '#fff', outline: ['M0 0L5 5'],
  regions: [
    { id: 'a', d: 'M0 0H50V100H0Z', initialColor: '#eee', paintable: true, z: 1 },
    { id: 'b', d: 'M50 0H100V100H50Z', initialColor: '#ddd', paintable: true, z: 2 },
  ],
};

describe('RegionCanvas rendering invariants', () => {
  // a stroke that started in A and was dragged over B is recorded against A only
  const s = addStroke(emptyState(), { id: 'k', regionId: 'a', color: '#f00', width: 20, points: [[10, 50], [90, 50]] });
  let container: HTMLElement;
  beforeEach(() => {
    container = render(<RegionCanvas doc={doc} state={s} />).container; // testing-library unmounts after every test
  });

  it('draws each stroke inside the clipPath of the region it belongs to', () => {
    const stroke = container.querySelector('[data-stroke="k"]')!;
    const group = stroke.closest('[data-clip]')!;
    expect(group.getAttribute('data-clip')).toBe('a');
    const clipId = group.getAttribute('clip-path')!.replace(/^url\(#|\)$/g, '');
    expect(container.querySelector(`clipPath[id="${clipId}"]`)).not.toBeNull();
    expect(container.querySelector('[data-clip="b"] [data-stroke]')).toBeNull(); // nothing leaks into B
  });
  it('puts the outline layer after every region group, so paint never covers the lines', () => {
    const outline = container.querySelector('[data-layer="outline"]')!;
    expect(container.querySelectorAll('[data-region-group]')).toHaveLength(2);
    for (const g of container.querySelectorAll('[data-region-group]')) {
      expect(g.compareDocumentPosition(outline) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });
  it('draws a rubber stroke in every region it passes, each clipped to that region', () => {
    const erased = addStroke(emptyState(), { id: 'e', regionId: '*', color: 'erase', width: 20, points: [[10, 50], [90, 50]] });
    const { container: c } = render(<RegionCanvas doc={doc} state={erased} />);
    for (const region of ['a', 'b']) expect(c.querySelector(`[data-clip="${region}"] [data-stroke="e"]`)).not.toBeNull();
  });
  it('gives each region its own clip path (no single global mask)', () => {
    const ids = [...container.querySelectorAll('[data-clip]')].map((g) => g.getAttribute('clip-path'));
    expect(new Set(ids).size).toBe(2);
  });
});
