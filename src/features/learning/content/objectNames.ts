/** Vietnamese names (with classifier) for pictures used in questions. Review with a native speaker before release. */
export const OBJECT_NAMES: Record<string, string> = {
  banana: 'quả chuối', cherry: 'quả anh đào', strawberry: 'quả dâu tây', pear: 'quả lê', peach: 'quả đào',
  duck: 'con vịt', pig: 'con heo', rabbit: 'con thỏ', sheep: 'con cừu', bird: 'con chim', cow: 'con bò', monkey: 'con khỉ',
  cat: 'con mèo', dog: 'con chó', elephant: 'con voi', frog: 'con ếch', bear: 'con gấu', turtle: 'con rùa', ant: 'con kiến',
  cookie: 'cái bánh quy', cupcake: 'cái bánh nhỏ', candy: 'cái kẹo', lollipop: 'cây kẹo mút',
  drum: 'cái trống', doll: 'con búp bê', block: 'khối gỗ', 'puzzle-piece': 'miếng ghép',
  ball: 'quả bóng', orange: 'quả cam', kite: 'cái diều', flower: 'bông hoa', leaf: 'chiếc lá', grape: 'chùm nho',
  gift: 'món quà', star: 'ngôi sao', apple: 'quả táo', car: 'chiếc xe', umbrella: 'cái ô',
};
export const objectName = (id: string): string => {
  const n = OBJECT_NAMES[id];
  if (!n) throw new Error(`No Vietnamese name for object ${id}`);
  return n;
};
