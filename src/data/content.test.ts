import { describe, expect, it } from 'vitest';
import { CAMPAIGNS } from '../scenes/decisive-battles/timeline';
import { validateContent } from '../utils/validateContent';
import { content } from './index';

describe('реестр контента', () => {
  it('целостен: id уникальны, даты корректны, ссылки на источники существуют', () => {
    expect(validateContent(content)).toEqual([]);
  });

  it('источники: 12+ записей разных типов, у каждой ссылка и дата проверки', () => {
    expect(content.sources.length).toBeGreaterThanOrEqual(12);
    expect(new Set(content.sources.map((s) => s.kind)).size).toBeGreaterThanOrEqual(4);
    for (const s of content.sources) {
      expect(s.url, s.id).toMatch(/^https:\/\//);
      expect(s.accessedAt, s.id).toBe('2026-11-30');
    }
  });

  it('события: 15–20, все 4 театра, у каждого координаты; ждут сверки (verified: false)', () => {
    expect(content.events.length).toBeGreaterThanOrEqual(15);
    expect(content.events.length).toBeLessThanOrEqual(20);
    expect(new Set(content.events.map((e) => e.theater))).toEqual(
      new Set(['europe', 'eastern-front', 'africa', 'pacific']),
    );
    for (const e of content.events) {
      expect(e.location, e.id).toBeDefined();
      expect(Math.abs(e.location?.lon ?? 999), e.id).toBeLessThanOrEqual(180);
      expect(Math.abs(e.location?.lat ?? 999), e.id).toBeLessThanOrEqual(90);
      expect(e.verified, e.id).toBe(false);
    }
  });

  it('5 решающих кампаний сцены есть в реестре событий', () => {
    const ids = new Set(content.events.map((e) => e.id));
    for (const c of CAMPAIGNS) expect(ids.has(c.eventId), c.eventId).toBe(true);
  });

  it('личности: у каждой раздел и источник; все ждут сверки', () => {
    expect(content.people.length).toBeGreaterThanOrEqual(9);
    for (const p of content.people) {
      expect(p.sources.length, p.id).toBeGreaterThan(0);
      expect(p.verified, p.id).toBe(false);
    }
  });
});
