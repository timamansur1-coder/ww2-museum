import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router';
import { describe, expect, it } from 'vitest';
import type { WarEvent } from '../../types/history';
import {
  filterEvents,
  hasLocation,
  periodOf,
  readMapParams,
  useMapState,
  writeMapParams,
} from './mapState';

// Тестовые заглушки: не исторические данные
const mock = (
  id: string,
  date: string,
  theater?: WarEvent['theater'],
  located = true,
): WarEvent => ({
  id,
  date,
  datePrecision: 'year',
  title: `Тестовое событие ${id}`,
  summary: 'Заглушка для теста',
  section: 'war',
  ...(theater && { theater }),
  ...(located && { location: { lon: 10, lat: 50, label: 'Тестовая точка' } }),
  mediaIds: [],
  sources: [],
  verified: true,
});

const EVENTS = [
  mock('a', '1939-09'),
  mock('b', '1941', 'eastern-front'),
  mock('c', '1942-06-04', 'pacific'),
  mock('d', '1943', 'eastern-front', false),
  mock('e', '1945-05', 'europe'),
];

const ids = (list: readonly WarEvent[]) => list.map((e) => e.id);

describe('фильтры карты', () => {
  it('periodOf: год из даты любой точности, вне 1939–1945 — null', () => {
    expect(periodOf('1939-09-01')).toBe('1939-1940');
    expect(periodOf('1942')).toBe('1941-1942');
    expect(periodOf('1943-07')).toBe('1943');
    expect(periodOf('1945-08-15')).toBe('1944-1945');
    expect(periodOf('1938')).toBeNull();
  });

  it('фильтрует по периоду, театру и их сочетанию', () => {
    expect(ids(filterEvents(EVENTS, { period: null, theater: null }))).toEqual(ids(EVENTS));
    expect(ids(filterEvents(EVENTS, { period: '1941-1942', theater: null }))).toEqual(['b', 'c']);
    expect(ids(filterEvents(EVENTS, { period: null, theater: 'eastern-front' }))).toEqual([
      'b',
      'd',
    ]);
    expect(ids(filterEvents(EVENTS, { period: '1943', theater: 'eastern-front' }))).toEqual(['d']);
    expect(filterEvents(EVENTS, { period: '1943', theater: 'pacific' })).toEqual([]);
  });

  it('на карту попадают только события с координатами', () => {
    expect(ids(EVENTS.filter(hasLocation))).toEqual(['a', 'b', 'c', 'e']);
  });
});

describe('URL карты', () => {
  it('читает корректные параметры', () => {
    const p = new URLSearchParams('period=1941-1942&theater=pacific&event=c');
    expect(readMapParams(p, EVENTS)).toEqual({
      period: '1941-1942',
      theater: 'pacific',
      eventId: 'c',
    });
  });

  it('игнорирует неизвестные значения и событие вне фильтра', () => {
    expect(
      readMapParams(new URLSearchParams('period=1950&theater=mars&event=zzz'), EVENTS),
    ).toEqual({
      period: null,
      theater: null,
      eventId: null,
    });
    expect(readMapParams(new URLSearchParams('period=1943&event=a'), EVENTS).eventId).toBeNull();
  });

  it('writeMapParams ставит и удаляет ключи, не трогая остальные', () => {
    const next = writeMapParams(new URLSearchParams('x=1&event=a'), {
      period: '1943',
      event: null,
    });
    expect(next.toString()).toBe('x=1&period=1943');
  });
});

describe('useMapState', () => {
  const setup = (url: string) =>
    renderHook(() => ({ map: useMapState(EVENTS), loc: useLocation() }), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>
      ),
    });

  it('выбор события пишет ?event= и даёт selected; повторный выбор null снимает его', () => {
    const { result } = setup('/map');
    act(() => result.current.map.select('c'));
    expect(result.current.loc.search).toBe('?event=c');
    expect(result.current.map.selected?.id).toBe('c');
    act(() => result.current.map.select(null));
    expect(result.current.loc.search).toBe('');
    expect(result.current.map.selected).toBeNull();
  });

  it('фильтр сохраняет выбранное событие, если оно подходит', () => {
    const { result } = setup('/map?event=c');
    act(() => result.current.map.setFilters({ theater: 'pacific' }));
    expect(new URLSearchParams(result.current.loc.search).get('event')).toBe('c');
    act(() => result.current.map.setFilters({ period: '1941-1942' }));
    expect(result.current.loc.search).toBe('?event=c&theater=pacific&period=1941-1942');
    expect(ids(result.current.map.visible)).toEqual(['c']);
  });

  it('фильтр снимает выбор, если событие под него не подходит; «все» удаляет ключ', () => {
    const { result } = setup('/map?period=1941-1942&event=b');
    act(() => result.current.map.setFilters({ theater: 'pacific' }));
    expect(result.current.loc.search).toBe('?period=1941-1942&theater=pacific');
    expect(result.current.map.selected).toBeNull();
    act(() => result.current.map.setFilters({ period: null, theater: null }));
    expect(result.current.loc.search).toBe('');
    expect(result.current.map.visible).toHaveLength(EVENTS.length);
  });
});
