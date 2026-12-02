import { describe, expect, it } from 'vitest';
import { content } from '../data';
import type {
  ContentRegistry,
  HistoricalFact,
  MediaItem,
  Person,
  Source,
  WarEvent,
} from '../types/history';
import { selectPublished, selectVerified } from './contentSelectors';
import { isValidDate, validateContent } from './validateContent';

// Служебные фикстуры: не исторические данные, только проверка правил.
const source: Source = {
  id: 'test-src',
  title: 'Тест',
  publisher: 'Тест',
  kind: 'archive',
  accessedAt: '2026-11-30',
};
const fact: HistoricalFact = {
  id: 'test-fact',
  text: 'Тест',
  sources: ['test-src'],
  verified: false,
};
const event: WarEvent = {
  id: 'test-event',
  date: '2000-01',
  datePrecision: 'month',
  title: 'Тест',
  summary: 'Тест',
  section: 'war',
  mediaIds: ['test-media'],
  sources: ['test-src'],
  verified: false,
};
const person: Person = {
  id: 'test-person',
  name: 'Тест',
  years: '—',
  country: 'Тест',
  role: 'Тест',
  category: 'commanders',
  bio: 'Тест',
  mediaIds: [],
  sources: ['test-src'],
  verified: false,
};
const media: MediaItem = {
  id: 'test-media',
  src: '/test.webp',
  alt: 'Тест',
  caption: 'Тест',
  author: 'Тест',
  year: '1941',
  sourceId: 'test-src',
  pageUrl: 'https://commons.wikimedia.org/wiki/File:Test.jpg',
  license: 'test',
  width: 1,
  height: 1,
};

const registry = (patch: Partial<ContentRegistry> = {}): ContentRegistry => ({
  sources: [source],
  facts: [fact],
  events: [event],
  people: [person],
  media: [media],
  ...patch,
});

describe('validateContent', () => {
  it('реальный реестр контента проходит проверку', () => {
    expect(validateContent(content)).toEqual([]);
  });

  it('корректные связи не дают ошибок', () => {
    expect(validateContent(registry())).toEqual([]);
  });

  it('факт без источника — ошибка', () => {
    const errors = validateContent(registry({ facts: [{ ...fact, sources: [] }] }));
    expect(errors).toContain('fact "test-fact": нет источника');
  });

  it('ссылка на несуществующий источник — ошибка', () => {
    const errors = validateContent(registry({ people: [{ ...person, sources: ['missing'] }] }));
    expect(errors).toContain('person "test-person": неизвестный источник "missing"');
  });

  it('повторяющийся id — ошибка', () => {
    const errors = validateContent(registry({ facts: [fact, fact] }));
    expect(errors).toContain('facts: повторяющийся id "test-fact"');
  });

  it('медиа без лицензии и ссылка на неизвестное медиа — ошибки', () => {
    const errors = validateContent(
      registry({
        media: [{ ...media, license: ' ' }],
        events: [{ ...event, mediaIds: ['missing'] }],
      }),
    );
    expect(errors).toContain('media "test-media": нет лицензии');
    expect(errors).toContain('"test-event": неизвестное медиа "missing"');
  });

  it('неверные даты события — ошибки', () => {
    expect(validateContent(registry({ events: [{ ...event, date: '2000-13' }] }))).toContain(
      'event "test-event": неверная дата',
    );
    expect(validateContent(registry({ events: [{ ...event, endDate: '1999-12' }] }))).toContain(
      'event "test-event": endDate раньше date',
    );
  });
});

describe('isValidDate', () => {
  it.each([
    ['2000-02-29', 'day', true],
    ['2001-02-29', 'day', false],
    ['2000-1-01', 'day', false],
    ['2000-12', 'month', true],
    ['2000', 'year', true],
    ['2000-01-01', 'year', false],
  ] as const)('%s (%s) → %s', (value, precision, expected) => {
    expect(isValidDate(value, precision)).toBe(expected);
  });
});

describe('selectVerified / selectPublished', () => {
  const mixed = registry({
    facts: [fact, { ...fact, id: 'test-fact-ok', verified: true }],
    events: [event, { ...event, id: 'test-event-ok', verified: true }],
    people: [person, { ...person, id: 'test-person-ok', verified: true }],
  });

  it('оставляет только verified: true', () => {
    const v = selectVerified(mixed);
    expect(v.facts.map((x) => x.id)).toEqual(['test-fact-ok']);
    expect(v.events.map((x) => x.id)).toEqual(['test-event-ok']);
    expect(v.people.map((x) => x.id)).toEqual(['test-person-ok']);
    expect(v.sources).toEqual(mixed.sources);
    expect(v.media).toEqual(mixed.media);
  });

  it('не мутирует исходный реестр', () => {
    selectVerified(mixed);
    expect(mixed.facts).toHaveLength(2);
  });

  it('в production отдаёт только проверенное, в dev — всё', () => {
    expect(selectPublished(mixed, true).facts).toHaveLength(1);
    expect(selectPublished(mixed, false).facts).toHaveLength(2);
  });
});
