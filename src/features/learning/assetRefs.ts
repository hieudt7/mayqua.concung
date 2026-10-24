import { hasNumber, hasObject } from '@/shared/lib/assets';
import { VI_LETTERS } from './content/viLetters';

/** Validates "object:<id>", "number:<n>", "letter:<X>" references against the kit manifest. */
export function assetExists(ref: string): boolean {
  const [kind, value] = [ref.slice(0, ref.indexOf(':')), ref.slice(ref.indexOf(':') + 1)];
  if (kind === 'object') return hasObject(value);
  if (kind === 'number') return hasNumber(Number(value));
  if (kind === 'letter') return VI_LETTERS.some((l) => l.upper === value);
  return false;
}
