import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PENCILS, PENCIL_COLORS } from '../data/palette';
import { PencilBox, shade } from './PencilBox';

describe('PencilBox', () => {
  it('has 24 distinct pencil colours', () => {
    expect(PENCILS).toHaveLength(24);
    expect(new Set(PENCIL_COLORS).size).toBe(24);
  });
  it('shows one pencil per colour, marks the chosen one and reports a pick', () => {
    const pick = vi.fn();
    render(<PencilBox colors={PENCIL_COLORS} value="#e8392b" onPick={pick} names={{ '#e8392b': 'đỏ' }} />);
    expect(screen.getAllByRole('radio')).toHaveLength(24);
    expect(screen.getByRole('radio', { name: 'Bút chì màu đỏ' })).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getAllByRole('radio')[10]);
    expect(pick).toHaveBeenCalledWith(PENCIL_COLORS[10]);
  });
  it('shade mixes toward white or black', () => {
    expect(shade('#808080', 1)).toBe('#ffffff');
    expect(shade('#808080', -1)).toBe('#000000');
    expect(shade('#ff0000', 0)).toBe('#ff0000');
  });
});
