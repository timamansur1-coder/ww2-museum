import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router';
import { describe, expect, it } from 'vitest';
import type { WarEvent } from '../../types/history';
import { HOLDERS, patternTile, swatch } from './atlas';
import {
  currentEvent,
  hasLocation,
  LAST_MONTH,
  monthIndex,
  monthIso,
  readAtlasParams,
  sliceAt,
  spanOf,
  useAtlasState,
} from './mapState';

// Тестовые заглушки: не исторические данные
const mock = (id: string, date: string, endDate?: string, located = true): WarEvent => ({
  id,
  date,
  ...(endDate && { endDate }),
  datePrecision: 'day',
  title: `Тестовое событие ${id}`,
  summary: 'Заглушка для теста',
  section: 'war',
  ...(located && { location: { lon: 10, lat: 50, label: 'Тестовая точка' } }),
  mediaIds: [],
  sources: [],
  verified: true,
});

const EVENTS = [
  mock('a', '1939-09-01'),
  mock('b', '1941-06-22', '1941-12-05'),
  mock('c', '1942-06-04', undefined, false),
  mock('d', '1945-09-02'),
];

describe('шкала атласа', () => {
  it('месяцы: сентябрь 1939 = 0, сентябрь 1945 = 72; края обрезаются', () => {
    expect(monthIndex('1939-09-01')).toBe(0);
    expect(monthIndex('1941-06')).toBe(21);
    expect(monthIndex('1942')).toBe(28);
    expect(monthIndex('1945-09-02')).toBe(LAST_MONTH);
    expect(monthIndex('1937-07-07')).toBe(0);
    expect(monthIso(0)).toBe('1939-09');
    expect(monthIso(4)).toBe('1940-01');
    expect(monthIso(LAST_MONTH)).toBe('1945-09');
  });

  it('срез — последний наступивший; событие — последнее начавшееся', () => {
    expect(sliceAt(0).id).toBe('s1');
    expect(sliceAt(monthIndex('1941-05')).id).toBe('s1');
    expect(sliceAt(monthIndex('1941-06')).id).toBe('s2');
    expect(sliceAt(monthIndex('1945-01')).id).toBe('s4');
    expect(sliceAt(LAST_MONTH).id).toBe('s5');
    expect(spanOf(EVENTS[1] as WarEvent)).toEqual({ from: 21, to: 27 });
    expect(currentEvent(EVENTS, 20)?.id).toBe('a');
    expect(currentEvent(EVENTS, 21)?.id).toBe('b');
    expect(currentEvent(EVENTS, 40)?.id).toBe('c');
  });

  it('URL: ?event= главнее ?date=, затем ?year=; мусор — сентябрь 1939', () => {
    const read = (q: string) => readAtlasParams(new URLSearchParams(q), EVENTS);
    expect(read('event=b&date=1944-01')).toEqual({ eventId: 'b', month: 21 });
    expect(read('date=1943-07')).toEqual({ eventId: null, month: 46 });
    expect(read('year=1943')).toEqual({ eventId: null, month: 40 });
    expect(read('year=1939')).toEqual({ eventId: null, month: 0 });
    expect(read('event=nope&date=1950-13&year=1812')).toEqual({ eventId: null, month: 0 });
    expect(hasLocation(EVENTS[2] as WarEvent)).toBe(false);
  });

  it('узоры флагов: плитка RGBA и CSS-образец для каждого держателя', () => {
    for (const h of HOLDERS) {
      const tile = patternTile(h);
      expect(tile.data).toHaveLength(tile.width * tile.height * 4);
      expect(swatch(h)).toMatch(
        h.dir === 'flag' ? /^url\("data:image\/svg/ : /^repeating-linear-gradient/,
      );
    }
  });

  it('флаг Германии: угол — поле, центр — крест, точка на круге вне креста — белая', () => {
    const germany = HOLDERS.find((h) => h.id === 'germany');
    if (germany?.dir !== 'flag') throw new Error('нет флага Германии');
    const { data, width } = patternTile(germany);
    const px = (x: number, y: number) => [
      ...data.slice((y * width + x) * 4, (y * width + x) * 4 + 3),
    ];
    expect(px(0, 0)).toEqual([0x8a, 0x3a, 0x31]);
    expect(px(40, 40)).toEqual([0x2e, 0x2d, 0x29]);
    // пустая клетка (1, 0) сетки креста внутри круга
    expect(px(42, 32)).toEqual([0xcf, 0xc8, 0xb8]);
  });
});

describe('useAtlasState', () => {
  const setup = (url: string) =>
    renderHook(() => ({ atlas: useAtlasState(EVENTS), loc: useLocation() }), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>
      ),
    });

  it('выбор события пишет только ?event=; шаги идут по событиям', () => {
    const { result } = setup('/map?date=1944-01&period=1943');
    expect(result.current.atlas.selected?.id).toBe('c');
    act(() => result.current.atlas.select('b'));
    expect(result.current.loc.search).toBe('?event=b');
    expect(result.current.atlas.month).toBe(21);
    act(() => result.current.atlas.step(1));
    expect(result.current.loc.search).toBe('?event=c');
    act(() => result.current.atlas.step(1));
    expect(result.current.atlas.isLast).toBe(true);
  });

  it('ползунок пишет ?date= и снимает ?event=; карточка — последнего начавшегося события', () => {
    const { result } = setup('/map?event=d');
    act(() => result.current.atlas.setMonth(22));
    expect(result.current.loc.search).toBe('?date=1941-07');
    expect(result.current.atlas.selected?.id).toBe('b');
    expect(result.current.atlas.slice.id).toBe('s2');
    act(() => result.current.atlas.setMonth(0));
    expect(result.current.atlas.isFirst).toBe(true);
  });
});
