import { describe, expect, it } from 'vitest';
import { COMPANION_VOICES, DEFAULT_NARRATOR, NARRATOR_VOICES, groupVoices, REGIONS } from './voices';
import { LAB_VOICES } from './VoiceLabPage';

const server = LAB_VOICES.map((v) => v.name);

describe('voice catalog', () => {
  it('offers the six companion voices chosen by the owner, by region and gender', () => {
    const view = COMPANION_VOICES.map((v) => `${v.region}/${v.gender}/${v.name}`).sort();
    expect(view).toEqual(['Bắc/Nam/Thiện Minh', 'Bắc/Nữ/Đoan Trang', 'Nam/Nam/Adam', 'Nam/Nữ/Trúc Ly', 'Trung/Nam/Quang Sơn', 'Trung/Nữ/Ngọc Trân'].sort());
  });

  it('offers the six narrator voices for stories and đồng dao', () => {
    const view = NARRATOR_VOICES.map((v) => `${v.region}/${v.gender}/${v.name}`).sort();
    expect(view).toEqual(['Bắc/Nam/Thiền Tâm Đức', 'Bắc/Nữ/Ngọc Linh', 'Nam/Nam/Đức Trí', 'Nam/Nữ/Mỹ Duyên', 'Trung/Nam/Quang Sơn', 'Trung/Nữ/Ngọc Trân'].sort());
    expect(NARRATOR_VOICES.map((v) => v.name)).toContain(DEFAULT_NARRATOR);
  });

  it('only names voices that the TTS server has', () => {
    for (const v of [...COMPANION_VOICES, ...NARRATOR_VOICES]) expect(server, v.name).toContain(v.name);
  });

  it('groups by Bắc, Trung, Nam with women before men and hides voices the server lacks', () => {
    const g = groupVoices(COMPANION_VOICES);
    expect(g.map((x) => x.region)).toEqual(REGIONS);
    for (const x of g) expect(x.voices.map((v) => v.gender)).toEqual(['Nữ', 'Nam']);
    const partial = groupVoices(COMPANION_VOICES, ['Adam', 'Trúc Ly']);
    expect(partial.map((x) => x.region)).toEqual(['Nam']);
  });
});
