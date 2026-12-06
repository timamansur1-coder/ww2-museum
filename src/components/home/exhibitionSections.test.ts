import { describe, expect, it } from 'vitest';
import { mediaById } from '../../data/media';
import { EXHIBITION } from './exhibitionSections';

describe('витрина «Экспозиция музея»', () => {
  it('шесть разделов по порядку брифа, у каждого свой маршрут', () => {
    expect(EXHIBITION.map((s) => s.to)).toEqual([
      '/map',
      '/war',
      '/figures',
      '/kyrgyzstan',
      '/holocaust',
      '/nuclear',
    ]);
  });

  it('снимки — точные копии записей реестра media.ts', () => {
    for (const { photo } of EXHIBITION) {
      const { id, src, alt, author, year, license, licenseUrl, pageUrl, width, height } = mediaById(
        photo.id,
      );
      expect(photo).toEqual({
        id,
        src,
        alt,
        author,
        year,
        license,
        licenseUrl,
        pageUrl,
        width,
        height,
      });
    }
  });

  it('все снимки сделаны в 1939–1945 годах (архивные, не современные фото памятников)', () => {
    for (const { photo } of EXHIBITION) {
      const year = Number(/\d{4}/.exec(photo.year)?.[0]);
      expect(year, photo.id).toBeGreaterThanOrEqual(1939);
      expect(year, photo.id).toBeLessThanOrEqual(1945);
    }
  });
});
