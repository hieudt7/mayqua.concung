const WORDS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín', 'mười', 'mười một', 'mười hai', 'mười ba', 'mười bốn', 'mười lăm', 'mười sáu', 'mười bảy', 'mười tám', 'mười chín', 'hai mươi'];
export const numberWord = (n: number): string => {
  const w = WORDS[n];
  if (w === undefined) throw new Error(`numberWord supports 0–20, got ${n}`);
  return w;
};
