import { describe, expect, it } from 'vitest';
import { CAMPAIGNS } from '../scenes/decisive-battles/timeline';
import { validateContent } from '../utils/validateContent';
import { campaignChapters } from './campaignChapters';
import { content } from './index';

describe('реестр контента', () => {
  it('целостен: id уникальны, даты корректны, ссылки на источники существуют', () => {
    expect(validateContent(content)).toEqual([]);
  });

  it('источники: 20+ записей разных типов; у веб-источника ссылка, у печатного — выходные данные', () => {
    expect(content.sources.length).toBeGreaterThanOrEqual(20);
    expect(new Set(content.sources.map((s) => s.kind)).size).toBeGreaterThanOrEqual(4);
    for (const s of content.sources) {
      // Печатное издание или документ без электронной копии — по выходным данным (реквизитам)
      if (s.kind === 'book' || (s.kind === 'document' && s.url === undefined))
        expect(s.reference, s.id).toBeTruthy();
      else expect(s.url, s.id).toMatch(/^https:\/\//);
      expect(['2026-11-30', '2026-12-02'], s.id).toContain(s.accessedAt);
    }
  });

  it('события: 15–20, все 4 театра, у каждого координаты; сверены (verified: true)', () => {
    expect(content.events.length).toBeGreaterThanOrEqual(15);
    expect(content.events.length).toBeLessThanOrEqual(20);
    expect(new Set(content.events.map((e) => e.theater))).toEqual(
      new Set(['europe', 'eastern-front', 'africa', 'pacific']),
    );
    for (const e of content.events) {
      expect(e.location, e.id).toBeDefined();
      expect(Math.abs(e.location?.lon ?? 999), e.id).toBeLessThanOrEqual(180);
      expect(Math.abs(e.location?.lat ?? 999), e.id).toBeLessThanOrEqual(90);
      expect(e.verified, e.id).toBe(true);
    }
  });

  it('5 решающих кампаний сцены есть в реестре событий', () => {
    const ids = new Set(content.events.map((e) => e.id));
    for (const c of CAMPAIGNS) expect(ids.has(c.eventId), c.eventId).toBe(true);
  });

  it('личности: 22, у каждой страна и источник', () => {
    expect(content.people).toHaveLength(22);
    for (const p of content.people) {
      expect(p.sources.length, p.id).toBeGreaterThan(0);
      expect(p.country.trim(), p.id).not.toBe('');
    }
    // Не опубликован (F5-01): Указ 1991 года не подтверждён источником — решение владельца
    expect(content.people.filter((p) => !p.verified).map((p) => p.id)).toEqual(['taranchiev']);
  });

  it('главы пяти кампаний /war: у каждой — три части очерка и источники из реестра', () => {
    const ids = new Set(content.sources.map((s) => s.id));
    for (const c of CAMPAIGNS) {
      const chapter = campaignChapters[c.id];
      expect(chapter, c.id).toBeDefined();
      if (!chapter) continue;
      for (const part of [chapter.background, chapter.course, chapter.significance]) {
        expect(part.length, c.id).toBeGreaterThan(0);
      }
      for (const id of [...chapter.sources, ...chapter.fact.sources]) expect(ids, id).toContain(id);
      expect(content.events.find((e) => e.id === c.eventId)?.verified, c.id).toBe(true);
    }
  });

  it('медиа: у каждого снимка подпись, автор, год, свободная лицензия и страница File: на Commons', () => {
    expect(content.media.length).toBeGreaterThanOrEqual(20);
    for (const m of content.media) {
      for (const field of [m.alt, m.caption, m.author, m.year])
        expect(field.trim(), m.id).not.toBe('');
      expect(m.license, m.id).toMatch(/^(Общественное достояние|CC BY(-SA)? [\d.]+( de)?)$/);
      expect(m.pageUrl, m.id).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
      expect(m.src, m.id).toMatch(
        /^\/images\/(war|nuclear|holocaust|kyrgyzstan|figures)\/[a-z0-9-]+\.jpg$/,
      );
      expect(m.width, m.id).toBeLessThanOrEqual(m.src.includes('/figures/') ? 600 : 1200);
    }
  });
});
