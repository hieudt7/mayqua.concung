export type NameValidation = { ok: true; name: string } | { ok: false; message: string };

/** Letters (incl. Vietnamese diacritics), spaces, hyphen and apostrophe; 1–24 chars after trimming. */
export function validateChildName(raw: string): NameValidation {
  const name = raw.trim().replace(/\s+/g, ' ');
  if (!name) return { ok: false, message: 'Hãy nhập tên của bé.' };
  if (name.length > 24) return { ok: false, message: 'Tên hơi dài, hãy dùng tối đa 24 ký tự.' };
  if (!/^[\p{L}][\p{L}\p{M} '’-]*$/u.test(name)) return { ok: false, message: 'Tên chỉ nên có chữ cái.' };
  return { ok: true, name };
}
