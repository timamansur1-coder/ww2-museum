import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router';
import { describe, expect, it } from 'vitest';
import type { WarEvent } from '../../types/history';
import {
  eventsOfYear,
  readTimelineParams,
  resolveMode,
  stepYear,
  useTimelineState,
  yearOf,
} from './timelineState';

// Тестовые заглушки: не исторические данные
const mock = (id: string, date: string): WarEvent => ({
  id,
  date,
  datePrecision: 'day',
  title: `Тестовое событие ${id}`,
  summary: 'Заглушка для теста',
  section: 'war',
  mediaIds: [],
  sources: [],
  verified: true,
});

const EVENTS = [
  mock('late-41', '1941-12'),
  mock('early-41', '1941-02-10'),
  mock('y43', '1943'),
  mock('y45', '1945-05-01'),
  mock('out', '1946-01-01'),
];

const ids = (list: readonly WarEvent[]) => list.map((e) => e.id);

describe('шкала 1939–1945', () => {
  it('yearOf: год из даты любой точности, вне шкалы — null', () => {
    expect(yearOf('1939-09-01')).toBe(1939);
    expect(yearOf('1943')).toBe(1943);
    expect(yearOf('1946-01-01')).toBeNull();
    expect(yearOf('abc')).toBeNull();
  });

  it('eventsOfYear: только события года, по возрастанию даты', () => {
    expect(ids(eventsOfYear(EVENTS, 1941))).toEqual(['early-41', 'late-41']);
    expect(ids(eventsOfYear(EVENTS, 1945))).toEqual(['y45']);
    expect(eventsOfYear(EVENTS, 1940)).toEqual([]);
  });

  it('stepYear: вперёд/назад и остановка на краях', () => {
    expect(stepYear(1941, 1)).toBe(1942);
    expect(stepYear(1941, -1)).toBe(1940);
    expect(stepYear(1939, -1)).toBe(1939);
    expect(stepYear(1945, 1)).toBe(1945);
  });

  it('resolveMode: 2D при reduced motion и без WebGL; выбор пользователя важнее reduced', () => {
    expect(resolveMode(null, { reduced: false, webgl: true })).toBe('3d');
    expect(resolveMode(null, { reduced: true, webgl: true })).toBe('2d');
    expect(resolveMode('3d', { reduced: true, webgl: true })).toBe('3d');
    expect(resolveMode('3d', { reduced: false, webgl: false })).toBe('2d');
    expect(resolveMode('2d', { reduced: false, webgl: true })).toBe('2d');
  });
});

describe('URL хронологии', () => {
  const read = (q: string) => readTimelineParams(new URLSearchParams(q), EVENTS);

  it('без параметров — 1939, без события', () => {
    expect(read('')).toEqual({ year: 1939, eventId: null });
  });

  it('год и событие этого года', () => {
    expect(read('year=1941&event=late-41')).toEqual({ year: 1941, eventId: 'late-41' });
  });

  it('событие без года задаёт год', () => {
    expect(read('event=y43')).toEqual({ year: 1943, eventId: 'y43' });
  });

  it('мусор и событие чужого года игнорируются', () => {
    expect(read('year=1950&event=nope')).toEqual({ year: 1939, eventId: null });
    expect(read('year=1942&event=y43')).toEqual({ year: 1942, eventId: null });
    expect(read('event=out')).toEqual({ year: 1939, eventId: null });
  });
});

describe('useTimelineState', () => {
  const setup = (url: string) =>
    renderHook(() => ({ t: useTimelineState(EVENTS), loc: useLocation() }), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>
      ),
    });

  it('step листает годы и пишет ?year=; на краях кнопки упираются', () => {
    const { result } = setup('/timeline');
    expect(result.current.t.isFirst).toBe(true);
    act(() => result.current.t.step(1));
    expect(result.current.loc.search).toBe('?year=1940');
    act(() => result.current.t.setYear(1945));
    expect(result.current.t.isLast).toBe(true);
    act(() => result.current.t.step(1));
    expect(result.current.loc.search).toBe('?year=1945');
  });

  it('select переключает на год события; смена года снимает выбор', () => {
    const { result } = setup('/timeline?year=1939');
    act(() => result.current.t.select('y43'));
    expect(result.current.loc.search).toBe('?year=1943&event=y43');
    expect(result.current.t.selected?.id).toBe('y43');
    act(() => result.current.t.step(-1));
    expect(result.current.loc.search).toBe('?year=1942');
    expect(result.current.t.selected).toBeNull();
  });

  it('select(null) снимает выбор, год остаётся', () => {
    const { result } = setup('/timeline?year=1941&event=early-41');
    expect(ids(result.current.t.yearEvents)).toEqual(['early-41', 'late-41']);
    act(() => result.current.t.select(null));
    expect(result.current.loc.search).toBe('?year=1941');
  });
});
