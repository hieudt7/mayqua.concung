import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { QuestionRenderer } from '../engine/QuestionRenderer';
import { extraMathQuestions } from '../questionBank';

describe('EquationGame', () => {
  const q = extraMathQuestions.find((x) => x.type === 'EQUATION' && x.payload.tokens[0] === 'x')!;

  it('shows the sum with a box for x and numeral choices only', () => {
    render(<QuestionRenderer question={q} locked={false} onSubmit={() => undefined} />);
    expect(screen.getByRole('img', { name: 'Số x cần tìm' })).toBeInTheDocument();
    if (q.type !== 'EQUATION') throw new Error('not an equation');
    for (const n of q.payload.options) expect(screen.getAllByRole('button', { name: `Số ${n}` }).length).toBeGreaterThan(0);
  });

  it('submits the tapped number', () => {
    if (q.type !== 'EQUATION') throw new Error('not an equation');
    const onSubmit = vi.fn();
    render(<QuestionRenderer question={q} locked={false} onSubmit={onSubmit} />);
    fireEvent.click(screen.getByRole('button', { name: `Số ${q.answer}` }));
    expect(onSubmit).toHaveBeenCalledWith({ type: 'EQUATION', value: q.answer });
  });
});
