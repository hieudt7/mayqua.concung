import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { QuestionRenderer } from '../engine/QuestionRenderer';
import { validateAnswer } from '../engine/AnswerValidator';
import { extraMathQuestions } from '../questionBank';

const q = extraMathQuestions.find((x) => x.type === 'EQUATION_FILL')!;

describe('EquationFillGame', () => {
  it('lists the numbers, and tapping fills x then y and sends the pair', () => {
    if (q.type !== 'EQUATION_FILL') throw new Error('not a fill question');
    const onSubmit = vi.fn();
    render(<QuestionRenderer question={q} locked={false} onSubmit={onSubmit} />);
    for (const n of q.payload.options) expect(screen.getAllByRole('button', { name: `Số ${n}` }).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: `Số ${q.answer.x}` }));
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: `Số ${q.answer.y}` }));
    expect(onSubmit).toHaveBeenCalledWith({ type: 'EQUATION_FILL', value: { x: q.answer.x, y: q.answer.y } });
  });

  it('takes a number back when its box is tapped', () => {
    if (q.type !== 'EQUATION_FILL') throw new Error('not a fill question');
    render(<QuestionRenderer question={q} locked={false} onSubmit={() => undefined} />);
    fireEvent.click(screen.getByRole('button', { name: `Số ${q.answer.x}` }));
    fireEvent.click(screen.getByRole('button', { name: new RegExp(`Ô x: số ${q.answer.x}`) }));
    expect(screen.getByRole('button', { name: 'Ô x trống' })).toBeInTheDocument();
  });

  it('accepts any pair that makes the sum true, and rejects one that does not', () => {
    expect(validateAnswer(q, { type: 'EQUATION_FILL', value: { x: q.answer.x as number, y: q.answer.y as number } } as never)).toBe(true);
    expect(validateAnswer(q, { type: 'EQUATION_FILL', value: { x: 1000, y: 0 } })).toBe(false);
  });
});
