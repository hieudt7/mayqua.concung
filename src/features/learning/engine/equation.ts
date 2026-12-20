import type { EquationToken } from '../types';

/** True when both sides of the sum are equal, with x and y replaced by the given numbers (read left to right, + and − only). */
export function equationHolds(tokens: EquationToken[], values: { x?: number; y?: number }): boolean {
  const at = tokens.indexOf('=');
  const side = (ts: EquationToken[]) => {
    let total = 0;
    let sign = 1;
    ts.forEach((t, i) => {
      if (i % 2 === 1) sign = t === '-' ? -1 : 1;
      else total += sign * (t === 'x' ? (values.x ?? NaN) : t === 'y' ? (values.y ?? NaN) : (t as number));
    });
    return total;
  };
  return at > 0 && side(tokens.slice(0, at)) === side(tokens.slice(at + 1));
}
