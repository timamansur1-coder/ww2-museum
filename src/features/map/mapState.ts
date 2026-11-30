import { useMemo } from 'react';
import { useSearchParams } from 'react-router';
import type { WarEvent } from '../../types/history';

export type Theater = NonNullable<WarEvent['theater']>;
export type MappedEvent = WarEvent & { location: NonNullable<WarEvent['location']> };

/** Этапы войны для фильтра карты: год берётся из начала `date` (YYYY…). */
export const PERIODS = [
  { id: '1939-1940', label: '1939–1940', from: 1939, to: 1940 },
  { id: '1941-1942', label: '1941–1942', from: 1941, to: 1942 },
  { id: '1943', label: '1943', from: 1943, to: 1943 },
  { id: '1944-1945', label: '1944–1945', from: 1944, to: 1945 },
] as const;
export type PeriodId = (typeof PERIODS)[number]['id'];

export const THEATERS: readonly { id: Theater; label: string }[] = [
  { id: 'europe', label: 'Европа' },
  { id: 'eastern-front', label: 'Восточный фронт' },
  { id: 'africa', label: 'Африка' },
  { id: 'pacific', label: 'Тихий океан' },
];

export interface MapFilters {
  period: PeriodId | null;
  theater: Theater | null;
}

export function periodOf(date: string): PeriodId | null {
  const year = Number(date.slice(0, 4));
  return PERIODS.find((p) => year >= p.from && year <= p.to)?.id ?? null;
}

export const hasLocation = (e: WarEvent): e is MappedEvent => e.location !== undefined;

export function filterEvents<T extends WarEvent>(events: readonly T[], f: MapFilters): T[] {
  return events.filter(
    (e) => (!f.period || periodOf(e.date) === f.period) && (!f.theater || e.theater === f.theater),
  );
}

/** Разбор `?period=&theater=&event=`: неизвестные значения и событие вне фильтра игнорируются. */
export function readMapParams(
  params: URLSearchParams,
  events: readonly WarEvent[],
): MapFilters & { eventId: string | null } {
  const period = PERIODS.find((p) => p.id === params.get('period'))?.id ?? null;
  const theater = THEATERS.find((t) => t.id === params.get('theater'))?.id ?? null;
  const id = params.get('event');
  const eventId = filterEvents(events, { period, theater }).some((e) => e.id === id) ? id : null;
  return { period, theater, eventId };
}

export function writeMapParams(
  params: URLSearchParams,
  patch: Partial<Record<'period' | 'theater' | 'event', string | null>>,
): URLSearchParams {
  const next = new URLSearchParams(params);
  for (const [key, value] of Object.entries(patch)) {
    if (value) next.set(key, value);
    else next.delete(key);
  }
  return next;
}

/** Состояние карты живёт в URL: ссылку на событие или отбор можно сохранить и отправить. */
export function useMapState(events: readonly WarEvent[]) {
  const [params, setParams] = useSearchParams();
  const { period, theater, eventId } = readMapParams(params, events);
  const visible = useMemo(
    () => filterEvents(events, { period, theater }),
    [events, period, theater],
  );

  const update = (patch: Parameters<typeof writeMapParams>[1]) =>
    setParams((prev) => writeMapParams(prev, patch), { replace: true });

  return {
    period,
    theater,
    eventId,
    visible,
    selected: visible.find((e) => e.id === eventId) ?? null,
    /** Смена фильтра снимает выбор, если событие под него больше не подходит. */
    setFilters(patch: Partial<MapFilters>) {
      const next = { period, theater, ...patch };
      const keep = filterEvents(events, next).some((e) => e.id === eventId);
      update({ period: next.period, theater: next.theater, event: keep ? eventId : null });
    },
    select: (id: string | null) => update({ event: id }),
  };
}
