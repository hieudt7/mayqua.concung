import { validateChildName } from './validateName';

describe('validateChildName', () => {
  it('accepts Vietnamese names with diacritics', () => {
    expect(validateChildName('  Bảo   Ngọc ')).toEqual({ ok: true, name: 'Bảo Ngọc' });
    expect(validateChildName('Đức Anh').ok).toBe(true);
  });
  it('rejects empty, digits, symbols and over-long names', () => {
    expect(validateChildName('   ').ok).toBe(false);
    expect(validateChildName('Bé123').ok).toBe(false);
    expect(validateChildName('<script>').ok).toBe(false);
    expect(validateChildName('a'.repeat(25)).ok).toBe(false);
  });
});
