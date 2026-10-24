import type { ArtDocument } from '../painting/types';

export interface PageMeta {
  id: string;
  title: string;
  category: string;
}

/** Pictures converted from line art (scripts/creative/convert-lineart.mjs): regions load on demand. */
const RASTER: (PageMeta & { load: () => Promise<{ default: { width: number; height: number; regions: ArtDocument['regions'] } }> })[] = [
  { id: 'sea-friends', title: 'Bạn dưới biển', category: 'Dưới biển', load: () => import('./generated/sea-friends.json') },
  { id: 'dream-jar', title: 'Lọ ước mơ', category: 'Giấc mơ', load: () => import('./generated/dream-jar.json') },
  { id: 'fruit-tea', title: 'Trà trái cây', category: 'Đồ ăn', load: () => import('./generated/fruit-tea.json') },
  { id: 'puppy-reading', title: 'Cún đọc sách', category: 'Thú cưng', load: () => import('./generated/puppy-reading.json') },
  { id: 'dumpling-box', title: 'Bánh bao ú', category: 'Đồ ăn', load: () => import('./generated/dumpling-box.json') },
  { id: 'ghost-bakers', title: 'Bạn ma làm bánh', category: 'Đồ ăn', load: () => import('./generated/ghost-bakers.json') },
  { id: 'turtle-garden', title: 'Rùa và khu vườn', category: 'Thiên nhiên', load: () => import('./generated/turtle-garden.json') },
  { id: 'dog-hood-girl', title: 'Bé mũ cún', category: 'Nhân vật', load: () => import('./generated/dog-hood-girl.json') },
  { id: 'cat-hoodie', title: 'Mèo áo choàng', category: 'Thú cưng', load: () => import('./generated/cat-hoodie.json') },
  { id: 'hen-chicks', title: 'Gà mẹ và gà con', category: 'Thú cưng', load: () => import('./generated/hen-chicks.json') },
  { id: 'clownfish', title: 'Cá hề', category: 'Dưới biển', load: () => import('./generated/clownfish.json') },
  { id: 'unicorn', title: 'Kỳ lân', category: 'Giấc mơ', load: () => import('./generated/unicorn.json') },
  { id: 'bunny-house', title: 'Nhà thỏ', category: 'Nhà cửa', load: () => import('./generated/bunny-house.json') },
  { id: 'goldfish', title: 'Cá vàng', category: 'Dưới biển', load: () => import('./generated/goldfish.json') },
  { id: 'frog-leaf', title: 'Ếch che lá', category: 'Thiên nhiên', load: () => import('./generated/frog-leaf.json') },
  { id: 'cat-garden', title: 'Mèo trong vườn', category: 'Thú cưng', load: () => import('./generated/cat-garden.json') },
  { id: 'dumpling-pile', title: 'Bánh bao vui', category: 'Đồ ăn', load: () => import('./generated/dumpling-pile.json') },
  { id: 'dino-sheet', title: 'Khủng long nhỏ', category: 'Giấc mơ', load: () => import('./generated/dino-sheet.json') },
  { id: 'cat-yarn', title: 'Mèo và cuộn len', category: 'Thú cưng', load: () => import('./generated/cat-yarn.json') },
  { id: 'girl-strawberry', title: 'Bé và dâu tây', category: 'Nhân vật', load: () => import('./generated/girl-strawberry.json') },
  { id: 'fruit-faces', title: 'Trái cây đáng yêu', category: 'Đồ ăn', load: () => import('./generated/fruit-faces.json') },
  { id: 'bunny-carrot', title: 'Thỏ ôm cà rốt', category: 'Thú cưng', load: () => import('./generated/bunny-carrot.json') },
  { id: 'dumpling-sea', title: 'Bánh bao đại dương', category: 'Dưới biển', load: () => import('./generated/dumpling-sea.json') },
  { id: 'girl-cat', title: 'Bé ôm mèo', category: 'Nhân vật', load: () => import('./generated/girl-cat.json') },
  { id: 'girl-cat-2', title: 'Bé và mèo con', category: 'Nhân vật', load: () => import('./generated/girl-cat-2.json') },
  { id: 'girl-flowers', title: 'Bé ôm hoa', category: 'Nhân vật', load: () => import('./generated/girl-flowers.json') },
  { id: 'princess', title: 'Công chúa', category: 'Nhân vật', load: () => import('./generated/princess.json') },
  { id: 'icecream-kawaii', title: 'Kem đáng yêu', category: 'Đồ ăn', load: () => import('./generated/icecream-kawaii.json') },
  { id: 'girl-braid', title: 'Cô bé tết tóc', category: 'Nhân vật', load: () => import('./generated/girl-braid.json') },
  { id: 'kitty-hood-girl', title: 'Bé mũ mèo', category: 'Nhân vật', load: () => import('./generated/kitty-hood-girl.json') },
  { id: 'bunny-hood-girl', title: 'Bé mũ thỏ', category: 'Nhân vật', load: () => import('./generated/bunny-hood-girl.json') },
  { id: 'batman', title: 'Siêu nhân dơi', category: 'Siêu anh hùng', load: () => import('./generated/batman.json') },
  { id: 'spiderman', title: 'Người nhện', category: 'Siêu anh hùng', load: () => import('./generated/spiderman.json') },
  { id: 'spiderman-hood', title: 'Người nhện áo choàng', category: 'Siêu anh hùng', load: () => import('./generated/spiderman-hood.json') },
  { id: 'captain-america', title: 'Đội trưởng khiên', category: 'Siêu anh hùng', load: () => import('./generated/captain-america.json') },
  { id: 'hulk', title: 'Người khổng lồ xanh', category: 'Siêu anh hùng', load: () => import('./generated/hulk.json') },
  { id: 'mario', title: 'Chú thợ ống nước', category: 'Nhân vật', load: () => import('./generated/mario.json') },
];

/** Hand-coloured samples of the converted pictures (scripts/creative/sample-fills.mjs): regionId → colour, loaded with the picture. */
const SAMPLES = import.meta.glob<Record<string, string>>(['./samples/*.json', '!./samples/*.seeds.json'], { import: 'default' });

export const PAGE_INDEX: PageMeta[] = RASTER.map(({ id, title, category }) => ({ id, title, category: category ?? '' }));

const cache = new Map<string, ArtDocument>();
/** A page that has already been loaded, if it has. */
export const cachedPage = (id: string) => cache.get(id);

export async function loadPage(id: string): Promise<ArtDocument | undefined> {
  const hit = cache.get(id);
  if (hit) return hit;
  const r = RASTER.find((x) => x.id === id);
  if (!r) return undefined;
  const data = (await r.load()).default;
  const sampleFills = await SAMPLES[`./samples/${id}.json`]?.();
  const doc: ArtDocument = { schemaVersion: 1, id, revision: 1, title: r.title, category: r.category, width: data.width, height: data.height, backgroundColor: '#ffffff', regions: data.regions, outline: [], partition: true, outlineImage: `/assets/creative/pages/${id}.png`, sampleFills };
  cache.set(id, doc);
  return doc;
}

