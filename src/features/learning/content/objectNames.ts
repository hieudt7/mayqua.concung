import type { Region } from '@/shared/types';

/**
 * Vietnamese names (with classifier) for pictures used in questions, in standard northern Vietnamese (the default).
 * Review with a native speaker before release.
 */
export const OBJECT_NAMES: Record<string, string> = {
  banana: 'quả chuối', cherry: 'quả anh đào', strawberry: 'quả dâu tây', pear: 'quả lê', peach: 'quả đào',
  duck: 'con vịt', pig: 'con lợn', rabbit: 'con thỏ', sheep: 'con cừu', bird: 'con chim', cow: 'con bò', monkey: 'con khỉ',
  cat: 'con mèo', dog: 'con chó', elephant: 'con voi', frog: 'con ếch', bear: 'con gấu', turtle: 'con rùa', ant: 'con kiến',
  cookie: 'cái bánh quy', cupcake: 'cái bánh nhỏ', candy: 'cái kẹo', lollipop: 'cây kẹo mút',
  drum: 'cái trống', doll: 'con búp bê', block: 'khối gỗ', 'puzzle-piece': 'miếng ghép',
  ball: 'quả bóng', orange: 'quả cam', kite: 'cái diều', flower: 'bông hoa', leaf: 'chiếc lá', grape: 'chùm nho',
  gift: 'món quà', star: 'ngôi sao', apple: 'quả táo', car: 'chiếc xe', umbrella: 'cái ô',
  egg: 'quả trứng', lemon: 'quả chanh', house: 'ngôi nhà', yacht: 'chiếc thuyền', 'rocking-horse': 'con ngựa gỗ',
};
/** Where the south says it differently (only the pictures that differ). */
export const SOUTH_NAMES: Record<string, string> = {
  pig: 'con heo',
  banana: 'trái chuối', cherry: 'trái anh đào', strawberry: 'trái dâu tây', pear: 'trái lê', peach: 'trái đào',
  orange: 'trái cam', apple: 'trái táo', lemon: 'trái chanh',
  ball: 'trái banh', umbrella: 'cái dù',
};
export const objectName = (id: string, region: Region = 'north'): string => {
  const n = (region === 'south' ? SOUTH_NAMES[id] : undefined) ?? OBJECT_NAMES[id];
  if (!n) throw new Error(`No Vietnamese name for object ${id}`);
  return n;
};
